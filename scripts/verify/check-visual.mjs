import fs from 'node:fs';
import path from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { DIST_DIR, DEPLOY_DIR, OUT_DIR, startServer, stopServer, launchBrowser, withHardTimeout } from './lib/server.mjs';
import { ROUTES } from '../../src/data/routes.js';

const timer = withHardTimeout(90000);
fs.mkdirSync(OUT_DIR, { recursive: true });
const SBS_DIR = path.join(OUT_DIR, 'sidebyside');
fs.mkdirSync(SBS_DIR, { recursive: true });

const newSrv = await startServer(DIST_DIR);
const oldSrv = await startServer(DEPLOY_DIR);
const browser = await launchBrowser();
console.log('Chromium version:', browser.version());

const TARGETS = [
  ...ROUTES.map((r) => ({ route: r.path, deploy: r.path === '/' ? '/' : `/${r.deployFile}` })),
  { route: '/404.html', deploy: '/contact.html' },
];

const ALL_VIEWPORTS = [375, 768, 1280];
const ALL_RUNS = [
  { name: 'normal', js: true, reducedMotion: 'no-preference' },
  { name: 'no-js', js: false, reducedMotion: 'no-preference' },
  { name: 'reduced-motion', js: true, reducedMotion: 'reduce' },
];
const args = process.argv.slice(2);
const fullPage = args.includes('--full-page');
const posArgs = args.filter((a) => !a.startsWith('--'));
const runFilter = posArgs[0];
const vpFilter = posArgs[1] ? Number(posArgs[1]) : null;
const RUNS = runFilter ? ALL_RUNS.filter((r) => r.name === runFilter) : ALL_RUNS;
const VIEWPORTS = vpFilter ? ALL_VIEWPORTS.filter((v) => v === vpFilter) : ALL_VIEWPORTS;

const counters = { pageerror: 0, consoleError: 0, consoleWarn: 0, requestFailed: 0 };
const allStyleDiffs = [];
const perRouteResults = [];
let maxPixelPct = 0;
let totalElementsCompared = 0;
let totalPropertiesCompared = 0;
const savedDiffs = [];
const fontReport = { react: new Set(), deploy: new Set(), fontFaces: [] };
let noJsVisibility = null;

function normVal(v = '') {
  return v
    .replace(/^(\d*\.?\d+)ms$/, (_, n) => `${Number(n) / 1000}s`)
    .replace(/^\.(\d+s)$/, '0.$1')
    .replace(/\b0%/g, '0px');
}

function diffPngBuffers(bufA, bufB, outPath) {
  const pngA = PNG.sync.read(bufA);
  const pngB = PNG.sync.read(bufB);
  const width = Math.min(pngA.width, pngB.width);
  const height = Math.min(pngA.height, pngB.height);
  const sizeMismatch = pngA.width !== pngB.width || pngA.height !== pngB.height;
  const crop = (png) => {
    if (png.width === width && png.height === height) return png.data;
    const out = Buffer.alloc(width * height * 4);
    for (let y = 0; y < height; y++) {
      png.data.copy(out, y * width * 4, y * png.width * 4, y * png.width * 4 + width * 4);
    }
    return out;
  };
  const diff = new PNG({ width, height });
  const numDiff = pixelmatch(crop(pngA), crop(pngB), diff.data, width, height, { threshold: 0.1 });
  const pct = Number(((numDiff / (width * height)) * 100).toFixed(4));
  fs.writeFileSync(outPath, PNG.sync.write(diff));
  if (pct > 0 || sizeMismatch) {
    savedDiffs.push({ outPath: path.relative(OUT_DIR, outPath), pct, sizeMismatch, a: `${pngA.width}x${pngA.height}`, b: `${pngB.width}x${pngB.height}` });
  }
  return { pct, sizeMismatch };
}

async function getSubtreeStyles(page, selector) {
  return page.evaluate((rootSel) => {
    const root = document.querySelector(rootSel);
    if (!root) return [];
    const results = [];
    const walk = (el, pathIdx) => {
      const cs = getComputedStyle(el);
      const props = {};
      for (let i = 0; i < cs.length; i++) {
        const k = cs[i];
        props[k] = cs.getPropertyValue(k);
      }
      const pseudos = {};
      for (const ps of ['::before', '::after']) {
        const pcs = getComputedStyle(el, ps);
        if (pcs.content && pcs.content !== 'none') {
          pseudos[ps] = {};
          for (let i = 0; i < pcs.length; i++) {
            const k = pcs[i];
            pseudos[ps][k] = pcs.getPropertyValue(k);
          }
        }
      }
      results.push({ path: pathIdx, tag: el.tagName, props, pseudos });
      Array.from(el.children).forEach((child, idx) => walk(child, `${pathIdx}.${idx}`));
    };
    walk(root, '0');
    return results;
  }, selector);
}

try {
  const cTmp = await browser.newContext();
  const pTmp = await cTmp.newPage();
  await pTmp.goto(`http://127.0.0.1:${newSrv.port}/`, { waitUntil: 'load' });
  fontReport.fontFaces = await pTmp.evaluate(() => {
    const faces = [];
    for (const sheet of document.styleSheets) {
      try {
        for (const rule of sheet.cssRules) {
          if (rule.type === CSSRule.FONT_FACE_RULE) faces.push(rule.cssText);
        }
      } catch {}
    }
    return faces;
  });
  await cTmp.close();

  for (const run of RUNS) {
    const ctxNew = await browser.newContext({ javaScriptEnabled: run.js, reducedMotion: run.reducedMotion });
    const ctxOld = await browser.newContext({ javaScriptEnabled: run.js, reducedMotion: run.reducedMotion });
    const pNew = await ctxNew.newPage();
    const pOld = await ctxOld.newPage();
    let currentIs404 = false;
    pNew.on('pageerror', (e) => { counters.pageerror++; console.error('PAGEERROR:', e.message); });
    pNew.on('console', (m) => {
      if (m.type() === 'error' && !(currentIs404 && m.text().includes('404'))) {
        counters.consoleError++;
        console.error('CONSOLE_ERROR:', m.text());
      }
      if (m.type() === 'warning') { counters.consoleWarn++; console.warn('CONSOLE_WARN:', m.text()); }
    });
    pNew.on('requestfailed', (r) => { counters.requestFailed++; console.error('REQ_FAIL:', r.url()); });

    for (const vp of VIEWPORTS) {
      await pNew.setViewportSize({ width: vp, height: 800 });
      await pOld.setViewportSize({ width: vp, height: 800 });

      for (const t of TARGETS) {
        currentIs404 = t.route === '/404.html';
        await Promise.all([
          pNew.goto(`http://127.0.0.1:${newSrv.port}${t.route}`, { waitUntil: 'load' }),
          pOld.goto(`http://127.0.0.1:${oldSrv.port}${t.deploy}`, { waitUntil: 'load' }),
        ]);

        // J1: Remove <main> unless --full-page; wait deterministically for fonts, images, and 2 consecutive identical rects (Node-side waits for no-js safety)
        const prepPage = async (pg, removeAriaCurrent, keepMain) => {
          await pg.evaluate(async ({ stripCurrent, keep }) => {
            if (!keep) {
              const main = document.querySelector('main');
              if (main) main.remove();
            }
            if (stripCurrent) {
              document.querySelectorAll('[aria-current="page"]').forEach((el) => el.removeAttribute('aria-current'));
            }
            await document.fonts.ready;
            window.scrollTo(0, 0);
            // Flush LayoutNG used-margin cache (Chromium 159 intermittently returns 0px for auto margins before a full layout pass)
            const prevDisplay = document.documentElement.style.display;
            document.documentElement.style.display = 'none';
            void document.documentElement.offsetHeight;
            document.documentElement.style.display = prevDisplay;
            void document.documentElement.offsetHeight;
          }, { stripCurrent: removeAriaCurrent, keep: keepMain });

          const snapFn = (keep) => {
            const imgsOk = Array.from(document.querySelectorAll(keep ? 'img' : '.header img, .site-footer img')).every((img) => img.complete);
            const els = Array.from(document.querySelectorAll('.header-inner, .footer-inner, .header .brand'));
            const rects = els.map((e) => {
              const r = e.getBoundingClientRect();
              const cs = getComputedStyle(e);
              return `${r.left},${r.top},${r.width},${r.height},${cs.marginLeft},${cs.marginRight}`;
            }).join('|');
            return { imgsOk, rects };
          };
          let prev = await pg.evaluate(snapFn, keepMain);
          for (let attempt = 0; attempt < 25; attempt++) {
            await new Promise((r) => setTimeout(r, 20));
            const curr = await pg.evaluate(snapFn, keepMain);
            if (curr.imgsOk && curr.rects === prev.rects && !curr.rects.includes(',0px,0px')) break;
            prev = curr;
          }
        };

        await Promise.all([prepPage(pNew, false, fullPage), prepPage(pOld, currentIs404, fullPage)]);

        // J4: Capture no-js visibility/hidden state once per viewport
        if (!run.js && t.route === '/') {
          const getVis = (pg) => pg.evaluate(() => ({
            menuToggleHidden: document.querySelector('.menu-toggle')?.hidden,
            menuToggleDisplay: getComputedStyle(document.querySelector('.menu-toggle')).display,
            navHidden: document.querySelector('#main-navigation')?.hidden,
            navDisplay: getComputedStyle(document.querySelector('#main-navigation')).display,
            subnavsHidden: Array.from(document.querySelectorAll('.subnav')).map((el) => ({ id: el.id, hidden: el.hidden })),
          }));
          noJsVisibility = noJsVisibility || {};
          noJsVisibility[vp] = { react: await getVis(pNew), deploy: await getVis(pOld) };
        }

        // J4: Computed-style diff on ALL runs (normal, no-js, reduced-motion) on representative stylesheet routes + 404
        let routeStyleDiffs = 0;
        let routeElems = 0;
        let routeProps = 0;
        const styleSelectors = fullPage ? ['body'] : ['.header', '.site-footer'];
        if (fullPage || ['/', '/books', '/press', '/business-development', '/personal-development', '/youtube', '/contact', '/404.html'].includes(t.route)) {
          for (const sel of styleSelectors) {
            const [sNew, sOld] = await Promise.all([getSubtreeStyles(pNew, sel), getSubtreeStyles(pOld, sel)]);
            const len = Math.max(sNew.length, sOld.length);
            for (let i = 0; i < len; i++) {
              routeElems++;
              totalElementsCompared++;
              const a = sNew[i], b = sOld[i];
              if (!a || !b || a.tag !== b.tag) {
                routeStyleDiffs++;
                allStyleDiffs.push({ run: run.name, route: t.route, vp, sel, idx: i, prop: 'STRUCTURE', new: a?.tag, old: b?.tag });
                continue;
              }
              fontReport.react.add(a.props['font-family']);
              fontReport.deploy.add(b.props['font-family']);
              for (const k of Object.keys(b.props)) {
                routeProps++;
                totalPropertiesCompared++;
                if (a.props[k] !== b.props[k] && normVal(a.props[k]) !== normVal(b.props[k])) {
                  routeStyleDiffs++;
                  allStyleDiffs.push({ run: run.name, route: t.route, vp, sel, path: a.path, tag: a.tag, prop: k, old: b.props[k], new: a.props[k] });
                }
              }
              for (const ps of ['::before', '::after']) {
                const pa = a.pseudos[ps] || {}, pb = b.pseudos[ps] || {};
                for (const k of new Set([...Object.keys(pa), ...Object.keys(pb)])) {
                  routeProps++;
                  totalPropertiesCompared++;
                  if (pa[k] !== pb[k] && normVal(pa[k]) !== normVal(pb[k])) {
                    routeStyleDiffs++;
                    allStyleDiffs.push({ run: run.name, route: t.route, vp, sel, path: a.path, tag: `${a.tag}${ps}`, prop: k, old: pb[k], new: pa[k] });
                  }
                }
              }
            }
          }
          // L1: Independent getBoundingClientRect-derived margin check vs getComputedStyle
          const getRectMargins = (pg) => pg.evaluate(() => ['.header-inner', '.footer-inner'].map((s) => {
            const el = document.querySelector(s);
            if (!el) return null;
            const r = el.getBoundingClientRect();
            const pr = el.parentElement.getBoundingClientRect();
            const cs = getComputedStyle(el);
            return { s, rectML: r.left - pr.left, rectMR: pr.right - r.right, csML: parseFloat(cs.marginLeft), csMR: parseFloat(cs.marginRight) };
          }));
          const [rmNew, rmOld] = await Promise.all([getRectMargins(pNew), getRectMargins(pOld)]);
          for (let idx = 0; idx < rmNew.length; idx++) {
            const a = rmNew[idx], b = rmOld[idx];
            if (!a || !b) continue;
            if (Math.abs(a.rectML - b.rectML) > 0.5 || Math.abs(a.rectMR - b.rectMR) > 0.5) {
              routeStyleDiffs++;
              allStyleDiffs.push({ run: run.name, route: t.route, vp, sel: a.s, prop: 'RECT_MARGIN_DIFF', old: `${b.rectML}/${b.rectMR}`, new: `${a.rectML}/${a.rectMR}` });
            }
            if (Math.abs(a.rectML - a.csML) > 0.5 || Math.abs(b.rectML - b.csML) > 0.5) {
              routeStyleDiffs++;
              allStyleDiffs.push({ run: run.name, route: t.route, vp, sel: a.s, prop: 'RECT_VS_CS_DISAGREE', old: `${b.rectML} vs ${b.csML}`, new: `${a.rectML} vs ${a.csML}` });
            }
          }
        }

        const slug = t.route === '/' ? 'home' : t.route.replace(/[/.]/g, '_');
        const shotPcts = {};
        const shotTargets = fullPage ? [['full', null]] : [['header', '.header'], ['footer', '.site-footer']];
        for (const [part, sel] of shotTargets) {
          const [bNew, bOld] = await Promise.all([
            sel ? pNew.locator(sel).screenshot({ animations: 'disabled' }) : pNew.screenshot({ fullPage: true, animations: 'disabled' }),
            sel ? pOld.locator(sel).screenshot({ animations: 'disabled' }) : pOld.screenshot({ fullPage: true, animations: 'disabled' }),
          ]);
          const diffOut = path.join(OUT_DIR, `${run.name}_${vp}_${slug}_${part}.png`);
          const { pct } = diffPngBuffers(bNew, bOld, diffOut);
          shotPcts[part] = pct;
          if (pct > maxPixelPct) maxPixelPct = pct;

          if (run.name === 'normal' && (vp === 375 || vp === 1280)) {
            fs.writeFileSync(path.join(SBS_DIR, `${vp}_${slug}_${part}_deploy.png`), bOld);
            fs.writeFileSync(path.join(SBS_DIR, `${vp}_${slug}_${part}_react.png`), bNew);
            fs.copyFileSync(diffOut, path.join(SBS_DIR, `${vp}_${slug}_${part}_diff.png`));
          }
        }

        perRouteResults.push({ run: run.name, vp, route: t.route, elems: routeElems, props: routeProps, styleDiffs: routeStyleDiffs, headerPct: shotPcts.header, footerPct: shotPcts.footer });
      }
    }

    // Interactive states with explicit 250ms transition settle wait (J3)
    if (run.js && (!vpFilter || vpFilter === 375)) {
      currentIs404 = false;
      await pNew.setViewportSize({ width: 375, height: 812 });
      await pOld.setViewportSize({ width: 375, height: 812 });
      await Promise.all([
        pNew.goto(`http://127.0.0.1:${newSrv.port}/`, { waitUntil: 'load' }),
        pOld.goto(`http://127.0.0.1:${oldSrv.port}/`, { waitUntil: 'load' }),
      ]);
      await Promise.all([
        pNew.evaluate(() => document.querySelector('main')?.remove()),
        pOld.evaluate(() => document.querySelector('main')?.remove()),
      ]);
      await Promise.all([pNew.click('.menu-toggle'), pOld.click('.menu-toggle')]);
      await Promise.all([pNew.waitForTimeout(250), pOld.waitForTimeout(250)]);
      const [bmNew, bmOld] = await Promise.all([
        pNew.locator('.header').screenshot({ animations: 'disabled' }),
        pOld.locator('.header').screenshot({ animations: 'disabled' }),
      ]);
      const { pct: mpct } = diffPngBuffers(bmNew, bmOld, path.join(OUT_DIR, `${run.name}_375_menu-open_header.png`));
      if (mpct > maxPixelPct) maxPixelPct = mpct;
      perRouteResults.push({ run: run.name, vp: 375, route: '/ (menu-open)', elems: 0, props: 0, styleDiffs: 0, headerPct: mpct, footerPct: 0 });
    }
    if (run.js && (!vpFilter || vpFilter === 1280)) {
      currentIs404 = false;
      await pNew.setViewportSize({ width: 1280, height: 800 });
      await pOld.setViewportSize({ width: 1280, height: 800 });
      await Promise.all([
        pNew.goto(`http://127.0.0.1:${newSrv.port}/`, { waitUntil: 'load' }),
        pOld.goto(`http://127.0.0.1:${oldSrv.port}/`, { waitUntil: 'load' }),
      ]);
      await Promise.all([
        pNew.evaluate(() => document.querySelector('main')?.remove()),
        pOld.evaluate(() => document.querySelector('main')?.remove()),
      ]);
      await Promise.all([
        pNew.click('button[aria-controls="about-links"]'),
        pOld.click('button[aria-controls="about-links"]'),
      ]);
      await Promise.all([pNew.waitForTimeout(250), pOld.waitForTimeout(250)]);
      const [bdNew, bdOld] = await Promise.all([
        pNew.locator('.header').screenshot({ animations: 'disabled' }),
        pOld.locator('.header').screenshot({ animations: 'disabled' }),
      ]);
      const { pct: dpct } = diffPngBuffers(bdNew, bdOld, path.join(OUT_DIR, `${run.name}_1280_about-open_header.png`));
      if (dpct > maxPixelPct) maxPixelPct = dpct;
      perRouteResults.push({ run: run.name, vp: 1280, route: '/ (about-open)', elems: 0, props: 0, styleDiffs: 0, headerPct: dpct, footerPct: 0 });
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

fs.writeFileSync(path.join(OUT_DIR, `visual-${runFilter || 'all'}-${vpFilter || 'all'}.json`), JSON.stringify({ perRouteResults, noJsVisibility, allStyleDiffs, savedDiffs }, null, 2));
console.log('=== SUMMARY ===');
console.log('Event counters:', counters);
console.log('@font-face rules:', fontReport.fontFaces.length);
console.log('React computed font-family:', [...fontReport.react]);
console.log('Deploy computed font-family:', [...fontReport.deploy]);
console.log(`Elements compared: ${totalElementsCompared} | Properties compared: ${totalPropertiesCompared} | Style diffs: ${allStyleDiffs.length}`);
if (noJsVisibility) console.log('no-js visibility:', JSON.stringify(noJsVisibility));
if (allStyleDiffs.length > 0) console.log('All style diffs:', JSON.stringify(allStyleDiffs, null, 2));
console.log(`Max pixel diff %: ${maxPixelPct}% | Non-zero diff images (${savedDiffs.length}):`, savedDiffs);
if (counters.pageerror + counters.consoleError + counters.consoleWarn + counters.requestFailed > 0 || maxPixelPct > 0.1 || allStyleDiffs.length > 0) {
  process.exit(1);
}
