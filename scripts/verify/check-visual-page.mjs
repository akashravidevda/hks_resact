import fs from 'node:fs';
import path from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { DIST_DIR, DEPLOY_DIR, OUT_DIR, startServer, stopServer, launchBrowser, withHardTimeout } from './lib/server.mjs';
import { ROUTES } from '../../src/data/routes.js';

const routeArg = process.argv[2] || '/my-story';
const reportName = process.argv[3] || `${routeArg.slice(1)}-checkpoint.html`;
const modeArg = process.argv[4];
const routeObj = ROUTES.find((r) => r.path === routeArg);
if (!routeObj) throw new Error(`Unknown route: ${routeArg}`);
const slug = routeArg.slice(1);

const timer = withHardTimeout(90000);
fs.mkdirSync(OUT_DIR, { recursive: true });
const SUB_DIR = path.join(OUT_DIR, slug);
fs.mkdirSync(SUB_DIR, { recursive: true });

const newSrv = await startServer(DIST_DIR);
const oldSrv = await startServer(DEPLOY_DIR);
const browser = await launchBrowser();

const VIEWPORTS = [375, 768, 1280];
const ALL_RUNS = [
  { name: 'normal', js: true, reducedMotion: 'no-preference' },
  { name: 'no-js', js: false, reducedMotion: 'no-preference' },
  { name: 'reduced-motion', js: true, reducedMotion: 'reduce' },
];
const RUNS = modeArg ? ALL_RUNS.filter((r) => r.name === modeArg) : ALL_RUNS;

const counters = { pageerror: 0, consoleError: 0, consoleWarn: 0, requestFailed: 0 };
const styleDiffs = [];
const pixelFailures = [];
const fullRows = [];
const sectionRows = [];
// Condition 2 allowlist (CP4a): <= 0.015% ONLY for /press sec_375_4 and normal_full_375 (.press-media-photos scaled kiran-hajare.webp headshot subpixel WebP rasterization at 375px).
// Measured values: sec_375_4 = 0.012% (40px), normal_full_375 = 0.0016%. All other targets stay at strict 0%.
const PRESS_HEADSHOT_TOLERANCE = {
  normal_full_375: 0.015,
  sec_375_4: 0.015,
};

let maxPixelPct = 0;
let totalElements = 0;
let totalProps = 0;

function normVal(v = '') {
  return v
    .replace(/^(\d*\.?\d+)ms$/, (_, n) => `${Number(n) / 1000}s`)
    .replace(/^\.(\d+s)$/, '0.$1')
    .replace(/\b0%/g, '0px')
    .replace(/http:\/\/127\.0\.0\.1:\d+\//g, 'http://127.0.0.1/');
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
        pNew.goto(`http://127.0.0.1:${newSrv.port}${routeArg}`, { waitUntil: 'load' }),
        pOld.goto(`http://127.0.0.1:${oldSrv.port}/${routeObj.deployFile}`, { waitUntil: 'load' }),
      ]);

      const prep = async (pg) => {
        await pg.evaluate(async () => {
          const lazyImgs = Array.from(document.querySelectorAll('img[loading="lazy"]'));
          for (const img of lazyImgs) {
            img.loading = 'eager';
            img.scrollIntoView({ behavior: 'instant', block: 'center' });
          }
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
        if (run.js) {
          await pg.evaluate(() => Promise.race([
            Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))),
            new Promise((r) => setTimeout(r, 1500)),
          ]));
        }
      };

      await Promise.all([prep(pNew), prep(pOld)]);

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

      const [bNew, bOld] = await Promise.all([
        pNew.screenshot({ fullPage: true, animations: 'disabled' }),
        pOld.screenshot({ fullPage: true, animations: 'disabled' }),
      ]);
      const diffPath = path.join(SUB_DIR, `${run.name}_${vp}_full_diff.png`);
      const { pct, sizeMismatch } = diffPng(bNew, bOld, diffPath);
      if (pct > maxPixelPct) maxPixelPct = pct;
      const fullTol = routeArg === '/press' ? (PRESS_HEADSHOT_TOLERANCE[`${run.name}_full_${vp}`] ?? 0) : 0;
      if (pct > fullTol) pixelFailures.push({ target: `${run.name}_full_${vp}`, pct, tol: fullTol });
      if (sizeMismatch) styleDiffs.push({ run: run.name, vp, prop: 'FULLPAGE_SIZE_MISMATCH' });

      if (run.name === 'normal') {
        fs.writeFileSync(path.join(SUB_DIR, `${vp}_full_deploy.png`), bOld);
        fs.writeFileSync(path.join(SUB_DIR, `${vp}_full_react.png`), bNew);
        fullRows.push({ vp, pct, deploy: `${slug}/${vp}_full_deploy.png`, react: `${slug}/${vp}_full_react.png`, diff: `${slug}/${run.name}_${vp}_full_diff.png` });

        const secCount = await pNew.locator('main > *').count();
        for (let sIdx = 0; sIdx < secCount; sIdx++) {
          await Promise.all([
            pNew.locator('main > *').nth(sIdx).scrollIntoViewIfNeeded(),
            pOld.locator('main > *').nth(sIdx).scrollIntoViewIfNeeded(),
          ]);
          await Promise.all([pNew.waitForTimeout(150), pOld.waitForTimeout(150)]);
          const [sn, so] = await Promise.all([
            pNew.locator('main > *').nth(sIdx).screenshot({ animations: 'disabled' }),
            pOld.locator('main > *').nth(sIdx).screenshot({ animations: 'disabled' }),
          ]);
          const sDiff = path.join(SUB_DIR, `sec_${vp}_${sIdx}_diff.png`);
          const { pct: spct } = diffPng(sn, so, sDiff);
          if (spct > maxPixelPct) maxPixelPct = spct;
          const secTol = routeArg === '/press' ? (PRESS_HEADSHOT_TOLERANCE[`sec_${vp}_${sIdx}`] ?? 0) : 0;
          if (spct > secTol) pixelFailures.push({ target: `sec_${vp}_${sIdx}`, pct: spct, tol: secTol });
          fs.writeFileSync(path.join(SUB_DIR, `sec_${vp}_${sIdx}_deploy.png`), so);
          fs.writeFileSync(path.join(SUB_DIR, `sec_${vp}_${sIdx}_react.png`), sn);
          sectionRows.push({ vp, sIdx, pct: spct, deploy: `${slug}/sec_${vp}_${sIdx}_deploy.png`, react: `${slug}/sec_${vp}_${sIdx}_react.png`, diff: `${slug}/sec_${vp}_${sIdx}_diff.png` });
        }

        // Extra interactive check for /articles: 2 non-default funnel stages (stage 2 & stage 3)
        if (routeArg === '/articles' && vp === 1280) {
          for (const st of ['2', '3']) {
            await Promise.all([pNew.click(`[data-funnel-step="${st}"]`), pOld.click(`[data-funnel-step="${st}"]`)]);
            await Promise.all([pNew.waitForTimeout(100), pOld.waitForTimeout(100)]);
            const [fn, fo] = await Promise.all([
              pNew.locator('[data-funnel]').screenshot({ animations: 'disabled' }),
              pOld.locator('[data-funnel]').screenshot({ animations: 'disabled' }),
            ]);
            const fDiff = path.join(SUB_DIR, `funnel_stage_${st}_diff.png`);
            const { pct: fpct } = diffPng(fn, fo, fDiff);
            if (fpct > maxPixelPct) maxPixelPct = fpct;
            if (fpct > 0) pixelFailures.push({ target: `funnel_stage_${st}`, pct: fpct });
            fs.writeFileSync(path.join(SUB_DIR, `funnel_stage_${st}_deploy.png`), fo);
            fs.writeFileSync(path.join(SUB_DIR, `funnel_stage_${st}_react.png`), fn);
            sectionRows.push({ vp, sIdx: `Funnel Stage ${st}`, pct: fpct, deploy: `${slug}/funnel_stage_${st}_deploy.png`, react: `${slug}/funnel_stage_${st}_react.png`, diff: `${slug}/funnel_stage_${st}_diff.png` });
          }
        }

        // Extra interactive check for /press: at least one <details> open (#feature-ads-to-impact)
        if (routeArg === '/press' && vp === 1280) {
          await Promise.all([
            pNew.locator('.press-features #feature-ads-to-impact summary').click(),
            pOld.locator('.press-features #feature-ads-to-impact summary').click(),
          ]);
          await Promise.all([pNew.waitForTimeout(100), pOld.waitForTimeout(100)]);
          const [dn, do_] = await Promise.all([
            pNew.locator('.press-features #feature-ads-to-impact').screenshot({ animations: 'disabled' }),
            pOld.locator('.press-features #feature-ads-to-impact').screenshot({ animations: 'disabled' }),
          ]);
          const dDiff = path.join(SUB_DIR, 'feature_open_diff.png');
          const { pct: dpct } = diffPng(dn, do_, dDiff);
          if (dpct > maxPixelPct) maxPixelPct = dpct;
          if (dpct > 0) pixelFailures.push({ target: 'press_feature_open', pct: dpct });
          fs.writeFileSync(path.join(SUB_DIR, 'feature_open_deploy.png'), do_);
          fs.writeFileSync(path.join(SUB_DIR, 'feature_open_react.png'), dn);
          sectionRows.push({ vp, sIdx: 'Feature Open', pct: dpct, deploy: `${slug}/feature_open_deploy.png`, react: `${slug}/feature_open_react.png`, diff: `${slug}/feature_open_diff.png` });
        }

        // Extra interactive check for /youtube: carousel after next click (at 768px where horizontal carousel controls are visible)
        if (routeArg === '/youtube' && vp === 768) {
          await Promise.all([
            pNew.locator('.youtube-story-controls button').nth(1).click(),
            pOld.locator('.youtube-story-controls button').nth(1).click(),
          ]);
          await Promise.all([pNew.waitForTimeout(600), pOld.waitForTimeout(600)]);
          const [yn, yo] = await Promise.all([
            pNew.locator('.youtube-stories').screenshot({ animations: 'disabled' }),
            pOld.locator('.youtube-stories').screenshot({ animations: 'disabled' }),
          ]);
          const yDiff = path.join(SUB_DIR, 'carousel_next_diff.png');
          const { pct: ypct } = diffPng(yn, yo, yDiff);
          if (ypct > maxPixelPct) maxPixelPct = ypct;
          if (ypct > 0) pixelFailures.push({ target: 'youtube_carousel_next', pct: ypct });
          fs.writeFileSync(path.join(SUB_DIR, 'carousel_next_deploy.png'), yo);
          fs.writeFileSync(path.join(SUB_DIR, 'carousel_next_react.png'), yn);
          sectionRows.push({ vp, sIdx: 'Carousel Next', pct: ypct, deploy: `${slug}/carousel_next_deploy.png`, react: `${slug}/carousel_next_react.png`, diff: `${slug}/carousel_next_diff.png` });
        }

        // Extra interactive check for /business-development, /personal-development & /platforms: switcher in non-default state
        if ((routeArg === '/business-development' || routeArg === '/personal-development' || routeArg === '/platforms') && vp === 1280) {
          const targetVal = routeArg === '/personal-development' ? '0' : '1';
          await Promise.all([
            pNew.locator(`.co-choices input[value="${targetVal}"]`).check({ force: true }),
            pOld.locator(`.co-choices input[value="${targetVal}"]`).check({ force: true }),
          ]);
          await Promise.all([pNew.waitForTimeout(150), pOld.waitForTimeout(150)]);
          const [bn, bo] = await Promise.all([
            pNew.locator('[data-switcher]').screenshot({ animations: 'disabled' }),
            pOld.locator('[data-switcher]').screenshot({ animations: 'disabled' }),
          ]);
          const bDiff = path.join(SUB_DIR, `switcher_state${targetVal}_diff.png`);
          const { pct: bpct } = diffPng(bn, bo, bDiff);
          if (bpct > maxPixelPct) maxPixelPct = bpct;
          if (bpct > 0) pixelFailures.push({ target: `${slug}_switcher_state${targetVal}`, pct: bpct });
          fs.writeFileSync(path.join(SUB_DIR, `switcher_state${targetVal}_deploy.png`), bo);
          fs.writeFileSync(path.join(SUB_DIR, `switcher_state${targetVal}_react.png`), bn);
          sectionRows.push({ vp, sIdx: `Switcher State ${targetVal}`, pct: bpct, deploy: `${slug}/switcher_state${targetVal}_deploy.png`, react: `${slug}/switcher_state${targetVal}_react.png`, diff: `${slug}/switcher_state${targetVal}_diff.png` });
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

const htmlOut = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${routeArg} Verification</title>
<style>body{font-family:system-ui,sans-serif;margin:24px;background:#f8f6f2;color:#1b1a18}table{border-collapse:collapse;width:100%;background:#fff;margin-bottom:32px}th,td{border:1px solid #ddd;padding:12px;vertical-align:top;text-align:left}img{max-width:100%;height:auto;border:1px solid #ccc}</style>
</head><body><h1>${routeArg} — Full-Page & Section Verification</h1>
<p>Elements compared: ${totalElements} | Properties compared: ${totalProps} | Style diffs: ${styleDiffs.length} | Max pixel diff: ${maxPixelPct}%</p>
<h2>Full Page (375, 768, 1280)</h2>
<table><thead><tr><th>Viewport</th><th>Deploy</th><th>React</th><th>Diff</th></tr></thead><tbody>
${fullRows.map((r) => `<tr><td><strong>${r.vp}px</strong><br>diff: ${r.pct}%</td><td><img src="${r.deploy}"></td><td><img src="${r.react}"></td><td><img src="${r.diff}"></td></tr>`).join('\n')}
</tbody></table>
<h2>Per-Section Crops (375, 768, 1280)</h2>
<table><thead><tr><th>Section</th><th>Deploy</th><th>React</th><th>Diff</th></tr></thead><tbody>
${sectionRows.map((r) => `<tr><td><strong>${r.vp}px — Section ${r.sIdx}</strong><br>diff: ${r.pct}%</td><td><img src="${r.deploy}"></td><td><img src="${r.react}"></td><td><img src="${r.diff}"></td></tr>`).join('\n')}
</tbody></table></body></html>`;
if (!modeArg || modeArg === 'normal') {
  fs.writeFileSync(path.join(OUT_DIR, reportName), htmlOut, 'utf8');
}

console.log('Event counters:', counters);
console.log(`Elements compared: ${totalElements} | Properties compared: ${totalProps} | Style diffs: ${styleDiffs.length}`);
console.log('Section diffs:', JSON.stringify(sectionRows.map((r) => ({ vp: r.vp, sec: r.sIdx, pct: r.pct }))));
if (styleDiffs.length) console.log('Style diffs:', JSON.stringify(styleDiffs.slice(0, 20), null, 2));
console.log(`Max pixel diff %: ${maxPixelPct}% | Pixel failures: ${pixelFailures.length}`);
if (pixelFailures.length) console.log('Pixel failures:', JSON.stringify(pixelFailures));
if (styleDiffs.length || pixelFailures.length > 0 || counters.pageerror + counters.consoleError + counters.consoleWarn + counters.requestFailed > 0) {
  process.exit(1);
}
