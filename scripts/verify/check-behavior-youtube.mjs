import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { DIST_DIR, DEPLOY_DIR, startServer, stopServer, launchBrowser, withHardTimeout } from './lib/server.mjs';

const timer = withHardTimeout(90000);

// 0. Static SSR HTML checks: controls hidden, no aria-disabled, 45 SVGs, sprite symbols resolve, 15 external links
const $static = cheerio.load(fs.readFileSync(path.join(DIST_DIR, 'youtube.html'), 'utf8'));
const symbolIds = new Set($static('svg.youtube-symbols symbol').map((_, s) => $static(s).attr('id')).get());
const useHrefs = $static('main svg use').map((_, u) => $static(u).attr('href')).get();
const staticChecks = {
  controlsHiddenInSsr: $static('.youtube-story-controls').attr('hidden') !== undefined,
  noAriaDisabledInSsr: $static('.youtube-story-controls button[aria-disabled]').length === 0,
  svgCount45: $static('main svg').length === 45,
  symbolCount7: symbolIds.size === 7,
  allUsesResolve: useHrefs.length > 0 && useHrefs.every((h) => h?.startsWith('#') && symbolIds.has(h.slice(1))),
  extLinkCount15: $static('main a[href^="http"]').length === 15,
};
if (!Object.values(staticChecks).every(Boolean)) {
  console.error('FAIL | static SSR youtube.html checks:', staticChecks);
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

    for (const vp of [375, 768, 1280]) {
      await pNew.setViewportSize({ width: vp, height: 800 });
      await pOld.setViewportSize({ width: vp, height: 800 });
      await Promise.all([
        pNew.goto(`http://127.0.0.1:${newSrv.port}/youtube`, { waitUntil: 'load' }),
        pOld.goto(`http://127.0.0.1:${oldSrv.port}/youtube.html`, { waitUntil: 'load' }),
      ]);
      await pNew.waitForFunction(() => document.querySelector('.youtube-story-controls button[aria-disabled]') !== null, null, { timeout: 2000 });

      const readCarousel = (pg) => pg.evaluate(() => {
        const ctrl = document.querySelector('.youtube-story-controls');
        const [prev, next] = ctrl.querySelectorAll('button');
        const list = document.querySelector('.youtube-story-list');
        return {
          controlsHidden: ctrl.hidden,
          prevDisabled: prev.getAttribute('aria-disabled'),
          nextDisabled: next.getAttribute('aria-disabled'),
          scrollLeft: Math.round(list.scrollLeft),
        };
      });

      const [c0New, c0Old] = await Promise.all([readCarousel(pNew), readCarousel(pOld)]);
      let clickOk = true;
      let endOk = true;
      if (!c0New.controlsHidden) {
        await Promise.all([
          pNew.locator('.youtube-story-controls button').nth(1).click(),
          pOld.locator('.youtube-story-controls button').nth(1).click(),
        ]);
        await Promise.all([pNew.waitForTimeout(reducedMotion === 'reduce' ? 100 : 600), pOld.waitForTimeout(reducedMotion === 'reduce' ? 100 : 600)]);
        const [c1New, c1Old] = await Promise.all([readCarousel(pNew), readCarousel(pOld)]);
        clickOk = c1New.prevDisabled === c1Old.prevDisabled && c1New.prevDisabled === 'false' && c1New.scrollLeft > 0;

        // Scroll to end
        const toEnd = (pg) => pg.evaluate(() => {
          const list = document.querySelector('.youtube-story-list');
          list.scrollLeft = list.scrollWidth;
        });
        await Promise.all([toEnd(pNew), toEnd(pOld)]);
        await Promise.all([pNew.waitForTimeout(150), pOld.waitForTimeout(150)]);
        const [ceNew, ceOld] = await Promise.all([readCarousel(pNew), readCarousel(pOld)]);
        endOk = ceNew.nextDisabled === ceOld.nextDisabled && ceNew.nextDisabled === 'true';
      }

      const initOk = JSON.stringify(c0New) === JSON.stringify(c0Old);
      if (!initOk || !clickOk || !endOk) failures++;
      console.log(`${initOk && clickOk && endOk ? 'PASS' : 'FAIL'} | vp=${vp} reducedMotion=${reducedMotion} | init=${initOk} click=${clickOk} end=${endOk}`);
    }

    if (reducedMotion === 'no-preference') {
      const readLinks = (pg) => pg.evaluate(() =>
        Array.from(document.querySelectorAll('main a[href^="http"]')).map((a) => ({
          href: a.getAttribute('href'),
          target: a.getAttribute('target'),
          rel: a.getAttribute('rel'),
        }))
      );
      const [lNew, lOld] = await Promise.all([readLinks(pNew), readLinks(pOld)]);
      const linksMatch = JSON.stringify(lNew) === JSON.stringify(lOld) && lNew.length === 15;
      if (!linksMatch) failures++;
      console.log(`${linksMatch ? 'PASS' : 'FAIL'} | extLinksMatch=${linksMatch} (${lNew.length} links) | svgs=45 symbols=7`);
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
