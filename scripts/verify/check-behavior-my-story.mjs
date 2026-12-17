import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { DIST_DIR, DEPLOY_DIR, startServer, stopServer, launchBrowser, withHardTimeout } from './lib/server.mjs';

const timer = withHardTimeout(90000);

// 0. Static SSR HTML must NOT contain data-motion-tracking or data-motion-current
const $static = cheerio.load(fs.readFileSync(path.join(DIST_DIR, 'my-story.html'), 'utf8'));
const staticTracking = $static('.ed-timeline').attr('data-motion-tracking') !== undefined;
const staticCurrent = $static('.ed-timeline li[data-motion-current]').length > 0;
if (staticTracking || staticCurrent) {
  console.error('FAIL | static SSR HTML must not contain data-motion-tracking or data-motion-current');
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
      pNew.goto(`http://127.0.0.1:${newSrv.port}/my-story`, { waitUntil: 'load' }),
      pOld.goto(`http://127.0.0.1:${oldSrv.port}/my-story.html`, { waitUntil: 'load' }),
    ]);
    await pNew.waitForFunction(() => document.querySelector('.ed-timeline')?.hasAttribute('data-motion-tracking'), null, { timeout: 2000 });

    // 1. After mount: data-motion-tracking="" is set on .ed-timeline
    const mountState = (pg) => pg.evaluate(() => ({
      tracking: document.querySelector('.ed-timeline')?.hasAttribute('data-motion-tracking'),
      currentIdx: [...document.querySelectorAll('.ed-timeline li')].findIndex((li) => li.hasAttribute('data-motion-current')),
    }));
    const [mNew, mOld] = await Promise.all([mountState(pNew), mountState(pOld)]);

    // 2. Hash CTA click (#journey-heading): spotlight + focus + first timeline item active
    await Promise.all([
      pNew.locator('a.ed-button[href="#journey-heading"]').click(),
      pOld.locator('a.ed-button[href="#journey-heading"]').click(),
    ]);
    await Promise.all([pNew.waitForTimeout(150), pOld.waitForTimeout(150)]);
    const hashState = (pg) => pg.evaluate(() => {
      const h = document.getElementById('journey-heading');
      return {
        hash: window.location.hash,
        hasDestClass: h?.classList.contains('motion-destination'),
        hasSpotlight: h?.hasAttribute('data-motion-spotlight'),
        focusedId: document.activeElement?.id,
        currentIdx: [...document.querySelectorAll('.ed-timeline li')].findIndex((li) => li.hasAttribute('data-motion-current')),
      };
    });
    const [hNew, hOld] = await Promise.all([hashState(pNew), hashState(pOld)]);

    // 3. Scroll to 4th timeline item -> active item updates identically
    await Promise.all([
      pNew.locator('.ed-timeline li').nth(3).scrollIntoViewIfNeeded(),
      pOld.locator('.ed-timeline li').nth(3).scrollIntoViewIfNeeded(),
    ]);
    await Promise.all([pNew.waitForTimeout(150), pOld.waitForTimeout(150)]);
    const [sNew, sOld] = await Promise.all([mountState(pNew), mountState(pOld)]);

    // 4. Internal links check
    const internalLinks = await pNew.evaluate(() =>
      Array.from(document.querySelectorAll('main a[href^="/"]')).map((a) => a.getAttribute('href'))
    );
    const linkStatuses = [];
    for (const href of [...new Set(internalLinks)]) {
      const res = await fetch(`http://127.0.0.1:${newSrv.port}${href}`);
      linkStatuses.push({ href, status: res.status });
    }

    const checks = {
      mountMatch: JSON.stringify(mNew) === JSON.stringify(mOld) && mNew.tracking === true,
      hashClickMatch: JSON.stringify(hNew) === JSON.stringify(hOld) && hNew.hasSpotlight && hNew.focusedId === 'journey-heading',
      scrollTrackMatch: JSON.stringify(sNew) === JSON.stringify(sOld) && sNew.currentIdx >= 0,
      internalLinksOk: linkStatuses.every((l) => l.status === 200),
    };
    const ok = Object.values(checks).every(Boolean);
    if (!ok) failures++;
    console.log(`${ok ? 'PASS' : 'FAIL'} | reducedMotion=${reducedMotion} |`, checks, '| links:', linkStatuses);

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
