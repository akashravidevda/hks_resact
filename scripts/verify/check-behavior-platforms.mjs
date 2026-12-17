import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { DIST_DIR, DEPLOY_DIR, startServer, stopServer, launchBrowser, withHardTimeout } from './lib/server.mjs';

const timer = withHardTimeout(90000);

// 0. Static SSR HTML checks (no runtime attributes, .co-choices[hidden], 3 SVGs, 0 ext links, 4 down-arrow links)
const $static = cheerio.load(fs.readFileSync(path.join(DIST_DIR, 'platforms.html'), 'utf8'));
const staticChecks = {
  noMotionDownLink: $static('.motion-down-link').length === 0,
  noDataReady: $static('[data-ready]').length === 0,
  noMotionEngaged: $static('[data-motion-engaged]').length === 0,
  choicesHiddenInSsr: $static('.co-choices').attr('hidden') !== undefined,
  svgCount3: $static('main svg').length === 3,
  extLinkCount0: $static('main a[href^="http"]').length === 0,
  downArrowHrefs:
    $static('main a[href="#admissionos"]').length === 2 &&
    $static('main a[href="#funnelforge"]').length === 1 &&
    $static('main a[href="#marathiads"]').length === 1,
};
if (!Object.values(staticChecks).every(Boolean)) {
  console.error('FAIL | static SSR platforms.html checks:', staticChecks);
  process.exit(1);
}

const newSrv = await startServer(DIST_DIR);
const oldSrv = await startServer(DEPLOY_DIR);
const browser = await launchBrowser();
let failures = 0;

try {
  for (const reducedMotion of ['no-preference', 'reduce']) {
    const ctxNew = await browser.newContext({ reducedMotion });
    const ctxOld = await browser.newContext({ reducedMotion });
    const pNew = await ctxNew.newPage();
    const pOld = await ctxOld.newPage();
    await pNew.setViewportSize({ width: 1280, height: 800 });
    await pOld.setViewportSize({ width: 1280, height: 800 });

    await Promise.all([
      pNew.goto(`http://127.0.0.1:${newSrv.port}/platforms`, { waitUntil: 'load' }),
      pOld.goto(`http://127.0.0.1:${oldSrv.port}/platforms.html`, { waitUntil: 'load' }),
    ]);
    await pNew.waitForFunction(() => document.querySelector('[data-switcher]')?.hasAttribute('data-ready'), null, { timeout: 2000 });

    // 1. Mount state: co-skip shell, 4 down-arrows, switcher ready
    const mountInspect = (pg) => pg.evaluate(() => {
      const m = document.querySelector('main');
      const sw = document.querySelector('[data-switcher]');
      return {
        bodyClass: document.body.className,
        mainId: m?.id || null,
        mainClass: m?.className || null,
        hasSkip: !!document.querySelector('a.co-skip'),
        downArrowCount: document.querySelectorAll('main a.motion-down-link').length,
        ready: sw?.hasAttribute('data-ready'),
        selected: sw?.getAttribute('data-selected'),
        choicesHidden: sw?.querySelector('.co-choices')?.hidden,
        panelsHidden: [...sw.querySelectorAll('[data-panel]')].map((p) => p.hidden),
      };
    });
    const [mNew, mOld] = await Promise.all([mountInspect(pNew), mountInspect(pOld)]);

    // 2. DataSwitcher interaction (select value=1, value=2)
    const swResults = [];
    for (const val of ['1', '2']) {
      await Promise.all([
        pNew.locator(`.co-choices input[value="${val}"]`).check({ force: true }),
        pOld.locator(`.co-choices input[value="${val}"]`).check({ force: true }),
      ]);
      const readSw = (pg) => pg.evaluate(() => {
        const sw = document.querySelector('[data-switcher]');
        return {
          engaged: sw.hasAttribute('data-motion-engaged'),
          selected: sw.getAttribute('data-selected'),
          panelsHidden: [...sw.querySelectorAll('[data-panel]')].map((p) => p.hidden),
        };
      });
      const [sn, so] = await Promise.all([readSw(pNew), readSw(pOld)]);
      swResults.push(JSON.stringify(sn) === JSON.stringify(so) && sn.engaged && sn.selected === val);
    }

    // 3. Hash spotlight on .co-platform-copy h2 for #admissionos, #funnelforge, #marathiads
    const spotResults = [];
    for (const [val, id] of [['0', 'admissionos'], ['1', 'funnelforge'], ['2', 'marathiads']]) {
      await Promise.all([
        pNew.locator(`.co-choices input[value="${val}"]`).check({ force: true }),
        pOld.locator(`.co-choices input[value="${val}"]`).check({ force: true }),
      ]);
      await Promise.all([
        pNew.locator(`a[href="#${id}"]`).last().click(),
        pOld.locator(`a[href="#${id}"]`).last().click(),
      ]);
      await Promise.all([pNew.waitForTimeout(250), pOld.waitForTimeout(250)]);
      const checkSpot = (pg) => pg.evaluate((tid) => {
        const row = document.getElementById(tid);
        const h2 = row?.querySelector('.co-platform-copy h2');
        return {
          dest: h2?.classList.contains('motion-destination'),
          spot: h2?.hasAttribute('data-motion-spotlight'),
          focused: document.activeElement === h2,
        };
      }, id);
      const [sn, so] = await Promise.all([checkSpot(pNew), checkSpot(pOld)]);
      const passSpot = JSON.stringify(sn) === JSON.stringify(so) && sn.dest && sn.spot && sn.focused;
      if (!passSpot) console.error('spotFail', id, reducedMotion, { sn, so });
      spotResults.push(passSpot);
    }

    const shellAndMountMatch =
      JSON.stringify(mNew) === JSON.stringify(mOld) &&
      mNew.hasSkip &&
      mNew.downArrowCount === 4 &&
      mNew.ready &&
      !mNew.choicesHidden;
    const switcherMatch = swResults.every(Boolean);
    const spotlightAll3 = spotResults.every(Boolean);
    const ok = shellAndMountMatch && switcherMatch && spotlightAll3;
    if (!ok) {
      failures++;
      console.error(`FAIL | reducedMotion=${reducedMotion}`, { mNew, mOld, swResults, spotResults });
    } else {
      console.log(`PASS | reducedMotion=${reducedMotion} |`, { shellAndMountMatch, switcherMatch, spotlightAll3 });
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

if (failures > 0) process.exit(1);
