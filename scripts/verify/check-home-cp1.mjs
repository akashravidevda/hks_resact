import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { DIST_DIR, DEPLOY_DIR, OUT_DIR, startServer, stopServer, launchBrowser, withHardTimeout } from './lib/server.mjs';

const timer = withHardTimeout(90000);
fs.mkdirSync(OUT_DIR, { recursive: true });
const CP1_DIR = path.join(OUT_DIR, 'cp1');
fs.mkdirSync(CP1_DIR, { recursive: true });

// 1. Hero HTML parity (static dist/index.html section.hero vs deploy/index.html section.hero)
const VOID_TAGS = new Set(['img', 'br', 'hr', 'input', 'meta', 'link']);
function canonicalize($, el, isDeploy = false) {
  if (!el || el.length === 0) return '';
  const node = el[0];
  if (node.type === 'text') return node.data.replace(/\s+/g, ' ');
  if (node.type !== 'tag') return '';
  const attrs = { ...(node.attribs || {}) };
  delete attrs['data-discover'];
  if (attrs.class === '') delete attrs.class;
  if (isDeploy) {
    if (attrs.href) attrs.href = attrs.href.replace(/^\.\/index\.html$/, '/').replace(/^\.\/([a-z0-9-]+)\.html$/, '/$1');
    if (attrs.src) attrs.src = attrs.src.replace(/^\.\/assets\//, '/assets/');
  }
  const attrStr = Object.keys(attrs).sort().map((k) => (attrs[k] === '' ? k : `${k}="${attrs[k]}"`)).join(' ');
  const open = attrStr ? `<${node.name} ${attrStr}>` : `<${node.name}>`;
  if (VOID_TAGS.has(node.name)) return open;
  const children = $(node).contents().toArray().map((c) => canonicalize($, $(c), isDeploy)).join('').replace(/> </g, '><').trim();
  return `${open}${children}</${node.name}>`;
}

const $dist = cheerio.load(fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf8'));
const $deploy = cheerio.load(fs.readFileSync(path.join(DEPLOY_DIR, 'index.html'), 'utf8'));
const heroHtmlMatch = canonicalize($dist, $dist('main section.hero'), false) === canonicalize($deploy, $deploy('main section.hero'), true);
console.log(`CP1 heroHtmlMatch=${heroHtmlMatch}`);

// 2. Visual, computed-style, and text parity for hero region across normal, no-js, reduced-motion at 375, 768, 1280
const newSrv = await startServer(DIST_DIR);
const oldSrv = await startServer(DEPLOY_DIR);
const browser = await launchBrowser();

const VIEWPORTS = [375, 768, 1280];
const RUNS = [
  { name: 'normal', js: true, reducedMotion: 'no-preference' },
  { name: 'no-js', js: false, reducedMotion: 'no-preference' },
  { name: 'reduced-motion', js: true, reducedMotion: 'reduce' },
];

const counters = { pageerror: 0, consoleError: 0, consoleWarn: 0, requestFailed: 0 };
const styleDiffs = [];
const textDiffs = [];
const shotRows = [];
let maxPixelPct = 0;
let totalElements = 0;
let totalProps = 0;

function normVal(v = '') {
  return v.replace(/^(\d*\.?\d+)ms$/, (_, n) => `${Number(n) / 1000}s`).replace(/^\.(\d+s)$/, '0.$1').replace(/\b0%/g, '0px');
}

function diffPng(bufA, bufB, outPath) {
  const pngA = PNG.sync.read(bufA);
  const pngB = PNG.sync.read(bufB);
  const width = Math.min(pngA.width, pngB.width);
  const height = Math.min(pngA.height, pngB.height);
  const crop = (png) => {
    if (png.width === width && png.height === height) return png.data;
    const out = Buffer.alloc(width * height * 4);
    for (let y = 0; y < height; y++) png.data.copy(out, y * width * 4, y * png.width * 4, y * png.width * 4 + width * 4);
    return out;
  };
  const diff = new PNG({ width, height });
  const numDiff = pixelmatch(crop(pngA), crop(pngB), diff.data, width, height, { threshold: 0.1 });
  fs.writeFileSync(outPath, PNG.sync.write(diff));
  return { pct: Number(((numDiff / (width * height)) * 100).toFixed(4)), sizeMismatch: pngA.width !== pngB.width || pngA.height !== pngB.height };
}

async function getBodyStyles(pg) {
  return pg.evaluate(() => {
    const root = document.body;
    const results = [];
    const walk = (el, pathIdx) => {
      if (el.tagName === 'SCRIPT') return;
      if (el.id === 'root') {
        Array.from(el.children).forEach((c, i) => walk(c, `${pathIdx}.${i}`));
        return;
      }
      const cs = getComputedStyle(el);
      const props = {};
      for (let i = 0; i < cs.length; i++) props[cs[i]] = cs.getPropertyValue(cs[i]);
      const pseudos = {};
      for (const ps of ['::before', '::after']) {
        const pcs = getComputedStyle(el, ps);
        if (pcs.content && pcs.content !== 'none') {
          pseudos[ps] = {};
          for (let i = 0; i < pcs.length; i++) pseudos[ps][pcs[i]] = pcs.getPropertyValue(pcs[i]);
        }
      }
      results.push({ path: pathIdx, tag: el.tagName, props, pseudos });
      Array.from(el.children).forEach((c, i) => walk(c, `${pathIdx}.${i}`));
    };
    const rootCs = getComputedStyle(root);
    const rootProps = {};
    for (let i = 0; i < rootCs.length; i++) rootProps[rootCs[i]] = rootCs.getPropertyValue(rootCs[i]);
    results.push({ path: '0', tag: root.tagName, props: rootProps, pseudos: {} });
    Array.from(root.children).forEach((c, i) => walk(c, `0.${i}`));
    return results;
  });
}

try {
  for (const run of RUNS) {
    const ctxNew = await browser.newContext({ javaScriptEnabled: run.js, reducedMotion: run.reducedMotion });
    const ctxOld = await browser.newContext({ javaScriptEnabled: run.js, reducedMotion: run.reducedMotion });
    const pNew = await ctxNew.newPage();
    const pOld = await ctxOld.newPage();
    pNew.on('pageerror', (e) => { counters.pageerror++; console.error('PAGEERROR:', e.message); });
    pNew.on('console', (m) => {
      if (m.type() === 'error') { counters.consoleError++; console.error('CONSOLE_ERROR:', m.text()); }
      if (m.type() === 'warning') { counters.consoleWarn++; console.warn('CONSOLE_WARN:', m.text()); }
    });
    pNew.on('requestfailed', (r) => { counters.requestFailed++; console.error('REQ_FAIL:', r.url()); });

    for (const vp of VIEWPORTS) {
      await pNew.setViewportSize({ width: vp, height: 800 });
      await pOld.setViewportSize({ width: vp, height: 800 });
      await Promise.all([
        pNew.goto(`http://127.0.0.1:${newSrv.port}/`, { waitUntil: 'load' }),
        pOld.goto(`http://127.0.0.1:${oldSrv.port}/`, { waitUntil: 'load' }),
      ]);

      const prep = async (pg, hideNonHero) => {
        await pg.evaluate(async (hide) => {
          if (hide) document.querySelectorAll('main > section:not(.hero)').forEach((el) => el.remove());
          await document.fonts.ready;
          window.scrollTo(0, 0);
          const prevDisplay = document.documentElement.style.display;
          document.documentElement.style.display = 'none';
          void document.documentElement.offsetHeight;
          document.documentElement.style.display = prevDisplay;
          void document.documentElement.offsetHeight;
        }, hideNonHero);
        for (let i = 0; i < 20; i++) {
          await new Promise((r) => setTimeout(r, 20));
          const ok = await pg.evaluate(() => Array.from(document.querySelectorAll('img')).every((img) => img.complete));
          if (ok) break;
        }
      };

      await Promise.all([prep(pNew, false), prep(pOld, true)]);

      // Text parity on main
      const getText = (pg) => pg.evaluate(() => document.querySelector('main').innerText.replace(/\s+/g, ' ').trim());
      const [tNew, tOld] = await Promise.all([getText(pNew), getText(pOld)]);
      if (tNew !== tOld) textDiffs.push({ run: run.name, vp, new: tNew, old: tOld });

      // Computed styles of ALL elements in body
      const [sNew, sOld] = await Promise.all([getBodyStyles(pNew), getBodyStyles(pOld)]);
      const len = Math.max(sNew.length, sOld.length);
      for (let i = 0; i < len; i++) {
        totalElements++;
        const a = sNew[i], b = sOld[i];
        if (!a || !b || a.tag !== b.tag) {
          styleDiffs.push({ run: run.name, vp, idx: i, prop: 'STRUCTURE', new: a?.tag, old: b?.tag });
          continue;
        }
        for (const k of Object.keys(b.props)) {
          totalProps++;
          if (a.props[k] !== b.props[k] && normVal(a.props[k]) !== normVal(b.props[k])) {
            styleDiffs.push({ run: run.name, vp, path: a.path, tag: a.tag, prop: k, old: b.props[k], new: a.props[k] });
          }
        }
      }

      // Hero element screenshot + fullPage hero-only screenshot
      const [bNew, bOld] = await Promise.all([
        pNew.locator('section.hero').screenshot({ animations: 'disabled' }),
        pOld.locator('section.hero').screenshot({ animations: 'disabled' }),
      ]);
      const diffPath = path.join(CP1_DIR, `${run.name}_${vp}_hero_diff.png`);
      const { pct } = diffPng(bNew, bOld, diffPath);
      if (pct > maxPixelPct) maxPixelPct = pct;

      if (run.name === 'normal') {
        fs.writeFileSync(path.join(CP1_DIR, `${vp}_hero_deploy.png`), bOld);
        fs.writeFileSync(path.join(CP1_DIR, `${vp}_hero_react.png`), bNew);
        shotRows.push({ vp, pct, deploy: `cp1/${vp}_hero_deploy.png`, react: `cp1/${vp}_hero_react.png`, diff: `cp1/${run.name}_${vp}_hero_diff.png` });
      }
    }
    await ctxNew.close();
    await ctxOld.close();
  }
} finally {
  clearTimeout(timer);
  await browser.close();
  await stopServer(newSrv);
  await stopServer(oldSrv);
}

// Generate verify-output/home-checkpoint1.html
const htmlOut = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Home CP1 Hero Verification</title>
<style>body{font-family:system-ui,sans-serif;margin:24px;background:#f8f6f2;color:#1b1a18}table{border-collapse:collapse;width:100%;background:#fff}th,td{border:1px solid #ddd;padding:12px;vertical-align:top;text-align:left}img{max-width:100%;height:auto;border:1px solid #ccc}.pass{color:#15803d;font-weight:700}.fail{color:#b91c1c;font-weight:700}</style>
</head><body><h1>Home Page — Checkpoint 1 (Hero Only)</h1>
<p>Hero HTML parity: <span class="${heroHtmlMatch ? 'pass' : 'fail'}">${heroHtmlMatch}</span> | Text diffs: ${textDiffs.length} | Style diffs: ${styleDiffs.length} | Max pixel diff: ${maxPixelPct}%</p>
<table><thead><tr><th>Viewport</th><th>Deploy</th><th>React</th><th>Diff</th></tr></thead><tbody>
${shotRows.map((r) => `<tr><td><strong>${r.vp}px</strong><br>diff: ${r.pct}%</td><td><img src="${r.deploy}"></td><td><img src="${r.react}"></td><td><img src="${r.diff}"></td></tr>`).join('\n')}
</tbody></table></body></html>`;
fs.writeFileSync(path.join(OUT_DIR, 'home-checkpoint1.html'), htmlOut, 'utf8');

console.log('Event counters:', counters);
console.log(`Elements compared: ${totalElements} | Properties compared: ${totalProps} | Style diffs: ${styleDiffs.length} | Text diffs: ${textDiffs.length}`);
if (styleDiffs.length) console.log('Style diffs:', JSON.stringify(styleDiffs.slice(0, 20), null, 2));
if (textDiffs.length) console.log('Text diffs:', JSON.stringify(textDiffs, null, 2));
console.log(`Max pixel diff %: ${maxPixelPct}%`);
if (!heroHtmlMatch || textDiffs.length || styleDiffs.length || maxPixelPct > 0.1 || counters.pageerror + counters.consoleError + counters.consoleWarn + counters.requestFailed > 0) {
  process.exit(1);
}
