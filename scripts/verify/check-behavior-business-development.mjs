import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { DIST_DIR, DEPLOY_DIR, startServer, stopServer, launchBrowser, withHardTimeout } from './lib/server.mjs';

const timer = withHardTimeout(90000);

// 0. Static SSR HTML checks (no runtime attributes, .co-choices[hidden], 4 SVGs, 2 ext links)
const $static = cheerio.load(fs.readFileSync(path.join(DIST_DIR, 'business-development.html'), 'utf8'));
const staticChecks = {
  noMotionDownLink: $static('.motion-down-link').length === 0,
  noDataReady: $static('[data-ready]').length === 0,
  noMotionEngaged: $static('[data-motion-engaged]').length === 0,
  noMotionAnswered: $static('[data-motion-answered]').length === 0,
  choicesHiddenInSsr: $static('.co-choices').attr('hidden') !== undefined,
  svgCount4: $static('main svg').length === 4,
  extLinkCount2: $static('main a[href^="http"]').length === 2,
};
if (!Object.values(staticChecks).every(Boolean)) {
  console.error('FAIL | static SSR business-development.html checks:', staticChecks);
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
      pNew.goto(`http://127.0.0.1:${newSrv.port}/business-development`, { waitUntil: 'load' }),
      pOld.goto(`http://127.0.0.1:${oldSrv.port}/business-development.html`, { waitUntil: 'load' }),
    ]);
    await pNew.waitForFunction(() => document.querySelector('[data-switcher]')?.hasAttribute('data-ready'), null, { timeout: 2000 });

    // 1. Explicit company-main shell + 4 down-arrows + DataSwitcher mount state
    const mountInspect = (pg) => pg.evaluate(() => {
      const m = document.querySelector('main');
      const sw = document.querySelector('[data-switcher]');
      return {
        bodyClass: document.body.className,
        mainId: m?.id || null,
        mainClass: m?.className || null,
        hasSkip: !!document.querySelector('a.ed-skip'),
        downArrowCount: document.querySelectorAll('main a.motion-down-link').length,
        ready: sw?.hasAttribute('data-ready'),
        selected: sw?.getAttribute('data-selected'),
        choicesHidden: sw?.querySelector('.co-choices')?.hidden,
        panelsHidden: [...sw.querySelectorAll('[data-panel]')].map((p) => p.hidden),
      };
    });
    const [mNew, mOld] = await Promise.all([mountInspect(pNew), mountInspect(pOld)]);

    // 2. DataSwitcher interaction (select 1 -> 2)
    await Promise.all([
      pNew.locator('.co-choices input[value="1"]').check({ force: true }),
      pOld.locator('.co-choices input[value="1"]').check({ force: true }),
    ]);
    const sw1 = (pg) => pg.evaluate(() => {
      const sw = document.querySelector('[data-switcher]');
      return {
        engaged: sw.hasAttribute('data-motion-engaged'),
        selected: sw.getAttribute('data-selected'),
        panelsHidden: [...sw.querySelectorAll('[data-panel]')].map((p) => p.hidden),
      };
    });
    const [s1New, s1Old] = await Promise.all([sw1(pNew), sw1(pOld)]);

    // 3. Hash spotlight on #clarity, #training, #management (selecting each switcher tab first so its link is visible)
    const spotResults = [];
    for (const [val, id] of [['0', 'clarity'], ['1', 'training'], ['2', 'management']]) {
      await Promise.all([
        pNew.locator(`.co-choices input[value="${val}"]`).check({ force: true }),
        pOld.locator(`.co-choices input[value="${val}"]`).check({ force: true }),
      ]);
      await Promise.all([
        pNew.locator(`a[href="#${id}"]`).click(),
        pOld.locator(`a[href="#${id}"]`).click(),
      ]);
      await Promise.all([pNew.waitForTimeout(100), pOld.waitForTimeout(100)]);
      const checkSpot = (pg) => pg.evaluate((tid) => {
        const el = document.getElementById(tid);
        return { dest: el?.classList.contains('motion-destination'), spot: el?.hasAttribute('data-motion-spotlight') };
      }, id);
      const [sn, so] = await Promise.all([checkSpot(pNew), checkSpot(pOld)]);
      spotResults.push(JSON.stringify(sn) === JSON.stringify(so) && sn.dest && sn.spot);
    }

    // 4. FAQ summary click -> open + data-motion-answered
    await Promise.all([
      pNew.locator('.co-faq details summary').first().click(),
      pOld.locator('.co-faq details summary').first().click(),
    ]);
    const faqRead = (pg) => pg.evaluate(() => {
      const d = document.querySelector('.co-faq details');
      return { open: d.open, answered: d.hasAttribute('data-motion-answered') };
    });
    const [fNew, fOld] = await Promise.all([faqRead(pNew), faqRead(pOld)]);

    const checks = {
      shellAndMountMatch: JSON.stringify(mNew) === JSON.stringify(mOld) && mNew.mainId === 'company-main' && mNew.downArrowCount === 4 && mNew.ready,
      switcherMatch: JSON.stringify(s1New) === JSON.stringify(s1Old) && s1New.engaged && s1New.selected === '1',
      spotlightAll3: spotResults.every(Boolean),
      faqMatch: JSON.stringify(fNew) === JSON.stringify(fOld) && fNew.open && fNew.answered,
    };
    const ok = Object.values(checks).every(Boolean);
    if (!ok) failures++;
    console.log(`${ok ? 'PASS' : 'FAIL'} | reducedMotion=${reducedMotion} |`, checks);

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
