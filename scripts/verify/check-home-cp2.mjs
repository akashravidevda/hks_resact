import fs from 'node:fs';
import path from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { DIST_DIR, DEPLOY_DIR, OUT_DIR, startServer, stopServer, launchBrowser, withHardTimeout } from './lib/server.mjs';

const timer = withHardTimeout(90000);
fs.mkdirSync(OUT_DIR, { recursive: true });
const CP2_DIR = path.join(OUT_DIR, 'cp2');
fs.mkdirSync(CP2_DIR, { recursive: true });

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
const fullRows = [];
const sectionRows = [];
// Condition 2 allowlist: <= 0.005% ONLY for #about-kiran (sec 4) portrait subpixel WebP rasterization at 375 and 1280 (and full-page captures containing it).
// Measured values: sec_375_4 = 0.002%, sec_1280_4 = 0.0014% (11px), full_375 = 0.001%, full_1280 = 0.0001%. All other targets stay at strict 0%.
const ABOUT_KIRAN_PORTRAIT_TOLERANCE = {
  full_375: 0.005,
  full_1280: 0.005,
  sec_375_4: 0.005,
  sec_1280_4: 0.005,
};
const pixelFailures = [];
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
      results.push({ path: pathIdx, tag: el.tagName, props });
      Array.from(el.children).forEach((c, i) => walk(c, `${pathIdx}.${i}`));
    };
    const rootCs = getComputedStyle(root);
    const rootProps = {};
    for (let i = 0; i < rootCs.length; i++) rootProps[rootCs[i]] = rootCs.getPropertyValue(rootCs[i]);
    results.push({ path: '0', tag: root.tagName, props: rootProps });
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

      const prep = async (pg) => {
        await pg.evaluate(async () => {
          document.querySelectorAll('img[loading="lazy"]').forEach((img) => { img.loading = 'eager'; });
          await document.fonts.ready;
          window.scrollTo(0, 0);
          const prevDisplay = document.documentElement.style.display;
          document.documentElement.style.display = 'none';
          void document.documentElement.offsetHeight;
          document.documentElement.style.display = prevDisplay;
          void document.documentElement.offsetHeight;
        });
        for (let i = 0; i < 40; i++) {
          await new Promise((r) => setTimeout(r, 25));
          const ok = await pg.evaluate(async () => {
            const imgs = Array.from(document.querySelectorAll('img'));
            if (!imgs.every((img) => img.complete && img.naturalWidth > 0)) return false;
            await Promise.all(imgs.map((img) => (img.decode ? img.decode().catch(() => {}) : Promise.resolve())));
            return true;
          });
          if (ok) break;
        }
      };

      await Promise.all([prep(pNew), prep(pOld)]);

      // Full body computed styles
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

      // Full-page screenshot
      const [bNew, bOld] = await Promise.all([
        pNew.screenshot({ fullPage: true, animations: 'disabled' }),
        pOld.screenshot({ fullPage: true, animations: 'disabled' }),
      ]);
      const diffPath = path.join(CP2_DIR, `${run.name}_${vp}_full_diff.png`);
      const { pct, sizeMismatch } = diffPng(bNew, bOld, diffPath);
      if (pct > maxPixelPct) maxPixelPct = pct;
      const fullTol = ABOUT_KIRAN_PORTRAIT_TOLERANCE[`full_${vp}`] ?? 0;
      if (pct > fullTol) pixelFailures.push({ target: `${run.name}_full_${vp}`, pct, tol: fullTol });
      if (sizeMismatch) styleDiffs.push({ run: run.name, vp, prop: 'FULLPAGE_SIZE_MISMATCH' });

      if (run.name === 'normal') {
        fs.writeFileSync(path.join(CP2_DIR, `${vp}_full_deploy.png`), bOld);
        fs.writeFileSync(path.join(CP2_DIR, `${vp}_full_react.png`), bNew);
        fullRows.push({ vp, pct, deploy: `cp2/${vp}_full_deploy.png`, react: `cp2/${vp}_full_react.png`, diff: `cp2/${run.name}_${vp}_full_diff.png` });
      }

      // Per-section crops at 375, 768, and 1280 in normal run
      if (run.name === 'normal') {
        const secCount = await pNew.locator('main > section').count();
        for (let sIdx = 0; sIdx < secCount; sIdx++) {
          if (sIdx === 1) {
            // Condition 1: deterministically trigger and settle .circuit-diagram data-motion-entered before #problems crop
            await Promise.all([
              pNew.locator('.circuit-diagram').scrollIntoViewIfNeeded(),
              pOld.locator('.circuit-diagram').scrollIntoViewIfNeeded(),
            ]);
            await Promise.all([
              pNew.waitForFunction(() => document.querySelector('.circuit-diagram')?.hasAttribute('data-motion-entered')),
              pOld.waitForFunction(() => document.querySelector('.circuit-diagram')?.hasAttribute('data-motion-entered')),
            ]);
            await Promise.all([pNew.waitForTimeout(400), pOld.waitForTimeout(400)]);
          }
          const [sn, so] = await Promise.all([
            pNew.locator('main > section').nth(sIdx).screenshot({ animations: 'disabled' }),
            pOld.locator('main > section').nth(sIdx).screenshot({ animations: 'disabled' }),
          ]);
          const sDiff = path.join(CP2_DIR, `sec_${vp}_${sIdx}_diff.png`);
          const { pct: spct } = diffPng(sn, so, sDiff);
          if (spct > maxPixelPct) maxPixelPct = spct;
          const secTol = ABOUT_KIRAN_PORTRAIT_TOLERANCE[`sec_${vp}_${sIdx}`] ?? 0;
          if (spct > secTol) pixelFailures.push({ target: `sec_${vp}_${sIdx}`, pct: spct, tol: secTol });
          fs.writeFileSync(path.join(CP2_DIR, `sec_${vp}_${sIdx}_deploy.png`), so);
          fs.writeFileSync(path.join(CP2_DIR, `sec_${vp}_${sIdx}_react.png`), sn);
          sectionRows.push({ vp, sIdx, pct: spct, deploy: `cp2/sec_${vp}_${sIdx}_deploy.png`, react: `cp2/sec_${vp}_${sIdx}_react.png`, diff: `cp2/sec_${vp}_${sIdx}_diff.png` });
        }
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

const htmlOut = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Home CP2 Full-Page Verification</title>
<style>body{font-family:system-ui,sans-serif;margin:24px;background:#f8f6f2;color:#1b1a18}table{border-collapse:collapse;width:100%;background:#fff;margin-bottom:32px}th,td{border:1px solid #ddd;padding:12px;vertical-align:top;text-align:left}img{max-width:100%;height:auto;border:1px solid #ccc}</style>
</head><body><h1>Home Page — Checkpoint 2 (Full Page)</h1>
<p>Elements compared: ${totalElements} | Properties compared: ${totalProps} | Style diffs: ${styleDiffs.length} | Max pixel diff: ${maxPixelPct}%</p>
<h2>Full Page (375, 768, 1280)</h2>
<table><thead><tr><th>Viewport</th><th>Deploy</th><th>React</th><th>Diff</th></tr></thead><tbody>
${fullRows.map((r) => `<tr><td><strong>${r.vp}px</strong><br>diff: ${r.pct}%</td><td><img src="${r.deploy}"></td><td><img src="${r.react}"></td><td><img src="${r.diff}"></td></tr>`).join('\n')}
</tbody></table>
<h2>Per-Section Crops (375, 768, 1280)</h2>
<table><thead><tr><th>Section</th><th>Deploy</th><th>React</th><th>Diff</th></tr></thead><tbody>
${sectionRows.map((r) => `<tr><td><strong>${r.vp}px — Section ${r.sIdx}</strong><br>diff: ${r.pct}%</td><td><img src="${r.deploy}"></td><td><img src="${r.react}"></td><td><img src="${r.diff}"></td></tr>`).join('\n')}
</tbody></table></body></html>`;
fs.writeFileSync(path.join(OUT_DIR, 'home-checkpoint2.html'), htmlOut, 'utf8');

console.log('Event counters:', counters);
console.log(`Elements compared: ${totalElements} | Properties compared: ${totalProps} | Style diffs: ${styleDiffs.length}`);
console.log('Section diffs:', JSON.stringify(sectionRows.map((r) => ({ vp: r.vp, sec: r.sIdx, pct: r.pct }))));
if (styleDiffs.length) console.log('Style diffs:', JSON.stringify(styleDiffs.slice(0, 20), null, 2));
console.log(`Max pixel diff %: ${maxPixelPct}% | Pixel failures: ${pixelFailures.length}`);
if (pixelFailures.length) console.log('Pixel failures:', JSON.stringify(pixelFailures));
if (styleDiffs.length || pixelFailures.length > 0 || counters.pageerror + counters.consoleError + counters.consoleWarn + counters.requestFailed > 0) {
  process.exit(1);
}
