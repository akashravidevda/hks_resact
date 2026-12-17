import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { DIST_DIR, DEPLOY_DIR, startServer, stopServer, launchBrowser, withHardTimeout } from './lib/server.mjs';

const timer = withHardTimeout(90000);

// 0. Static SSR HTML checks
const $static = cheerio.load(fs.readFileSync(path.join(DIST_DIR, 'personal-development.html'), 'utf8'));
const $img = $static('main img');
const $ext = $static('main a[href^="http"]');
const staticChecks = {
  noMotionDownLink: $static('.motion-down-link').length === 0,
  noDataReady: $static('[data-ready]').length === 0,
  noMotionEngaged: $static('[data-motion-engaged]').length === 0,
  choicesHiddenInSsr: $static('.co-choices').attr('hidden') !== undefined,
  svgCount6: $static('main svg').length === 6,
  extLinkCount1: $ext.length === 1 && $ext.attr('href') === 'https://rzp.io/rzp/IPZgTGU',
  imgMatch:
    $img.length === 1 &&
    $img.attr('src') === '/assets/images/portraits/kiran-hajare.webp' &&
    $img.attr('width') === '1200' &&
    $img.attr('height') === '1801' &&
    $img.attr('alt') === 'Kiran Hajare' &&
    $img.attr('fetchpriority') === 'high',
};
if (!Object.values(staticChecks).every(Boolean)) {
  console.error('FAIL | static SSR personal-development.html checks:', staticChecks);
  process.exit(1);
}

const newSrv = await startServer(DIST_DIR);
const oldSrv = await startServer(DEPLOY_DIR);
const browser = await launchBrowser();
let failures = 0;

try {
  for (const reducedMotion of ['no-preference', 'reduce']) {
    for (const vp of [375, 768, 1280]) {
      const ctxNew = await browser.newContext({ reducedMotion });
      const ctxOld = await browser.newContext({ reducedMotion });
      const pNew = await ctxNew.newPage();
      const pOld = await ctxOld.newPage();
      await pNew.setViewportSize({ width: vp, height: 800 });
      await pOld.setViewportSize({ width: vp, height: 800 });

      await Promise.all([
        pNew.goto(`http://127.0.0.1:${newSrv.port}/personal-development`, { waitUntil: 'load' }),
        pOld.goto(`http://127.0.0.1:${oldSrv.port}/personal-development.html`, { waitUntil: 'load' }),
      ]);
      await pNew.waitForFunction(() => document.querySelector('[data-switcher]')?.hasAttribute('data-ready'), null, { timeout: 2000 });
      await Promise.all([
        pNew.evaluate(() => document.fonts.ready),
        pOld.evaluate(() => document.fonts.ready),
      ]);

      const readDial = (pg) => pg.evaluate(() => {
        const m = document.querySelector('main');
        const sw = document.querySelector('[data-switcher]');
        const dial = sw?.querySelector('.co-dial i');
        const lbl = sw?.querySelector('[data-choice-label]');
        return {
          bodyClass: document.body.className,
          mainId: m?.id || null,
          hasSkip: !!document.querySelector('a.co-skip'),
          downArrowCount: document.querySelectorAll('main a.motion-down-link').length,
          ready: sw?.hasAttribute('data-ready'),
          engaged: sw?.hasAttribute('data-motion-engaged'),
          selected: sw?.getAttribute('data-selected'),
          choicesHidden: sw?.querySelector('.co-choices')?.hidden,
          dialAngle: dial?.style.getPropertyValue('--dial-angle') || '',
          choiceText: lbl?.textContent || '',
          hasFitPillar: lbl?.hasAttribute('data-fit-pillar'),
          fitPillarSize: lbl?.style.getPropertyValue('--fit-pillar-size') || '',
          panelsHidden: [...sw.querySelectorAll('[data-panel]')].map((p) => p.hidden),
        };
      });

      const [mountNew, mountOld] = await Promise.all([readDial(pNew), readDial(pOld)]);
      const seqNew = [mountNew];
      const seqOld = [mountOld];

      // Test shortestTurn across 0 -> 5 -> 0
      for (const val of ['0', '5', '0']) {
        await Promise.all([
          pNew.locator(`.co-choices input[value="${val}"]`).check({ force: true }),
          pOld.locator(`.co-choices input[value="${val}"]`).check({ force: true }),
        ]);
        const settleMs = reducedMotion === 'reduce' ? 50 : 450;
        await Promise.all([pNew.waitForTimeout(settleMs), pOld.waitForTimeout(settleMs)]);
        const [rn, ro] = await Promise.all([readDial(pNew), readDial(pOld)]);
        seqNew.push(rn);
        seqOld.push(ro);
      }

      // Hash spotlight on #framework -> #framework-title (at 1280)
      let spotOk = true;
      if (vp === 1280) {
        await Promise.all([
          pNew.locator('a[href="#framework"]').click(),
          pOld.locator('a[href="#framework"]').click(),
        ]);
        await Promise.all([pNew.waitForTimeout(100), pOld.waitForTimeout(100)]);
        const checkSpot = (pg) => pg.evaluate(() => {
          const el = document.getElementById('framework-title');
          return {
            dest: el?.classList.contains('motion-destination'),
            spot: el?.hasAttribute('data-motion-spotlight'),
          };
        });
        const [sn, so] = await Promise.all([checkSpot(pNew), checkSpot(pOld)]);
        spotOk = JSON.stringify(sn) === JSON.stringify(so) && sn.dest && sn.spot;
      }

      const dialMatch = JSON.stringify(seqNew) === JSON.stringify(seqOld);
      const ok = dialMatch && spotOk && mountNew.downArrowCount === 1 && mountNew.hasSkip;
      if (!ok) {
        failures++;
        console.error(`FAIL | vp=${vp} reducedMotion=${reducedMotion}`, { dialMatch, spotOk, seqNew, seqOld });
      } else {
        console.log(`PASS | vp=${vp} reducedMotion=${reducedMotion} | angles=${seqNew.map((s) => s.dialAngle).join('->')} | fitSize=${mountNew.fitPillarSize || 'none'} | spotOk=${spotOk}`);
      }

      await ctxNew.close();
      await ctxOld.close();
    }
  }
} finally {
  clearTimeout(timer);
  await browser.close();
  await stopServer(newSrv);
  await stopServer(oldSrv);
}

if (failures > 0) process.exit(1);
