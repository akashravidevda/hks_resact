import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { DIST_DIR, DEPLOY_DIR, startServer, stopServer, launchBrowser, withHardTimeout } from './lib/server.mjs';

const timer = withHardTimeout(90000);

// 0. Static SSR HTML must NOT contain motion-down-link or data-motion-entered
const $static = cheerio.load(fs.readFileSync(path.join(DIST_DIR, 'mission.html'), 'utf8'));
if ($static('.motion-down-link').length > 0 || $static('[data-motion-entered]').length > 0) {
  console.error('FAIL | static SSR mission.html must not contain motion-down-link or data-motion-entered');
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
      pNew.goto(`http://127.0.0.1:${newSrv.port}/mission`, { waitUntil: 'load' }),
      pOld.goto(`http://127.0.0.1:${oldSrv.port}/mission.html`, { waitUntil: 'load' }),
    ]);
    await pNew.waitForFunction(() => document.querySelector('a.ed-button')?.classList.contains('motion-down-link'), null, { timeout: 2000 });
    await pNew.waitForFunction(() => document.querySelector('.launch-steps')?.hasAttribute('data-motion-entered'), null, { timeout: 2000 });
    await pOld.waitForFunction(() => document.querySelector('.launch-steps')?.hasAttribute('data-motion-entered'), null, { timeout: 2000 });

    const mountState = (pg) => pg.evaluate(() => ({
      hasDownClass: document.querySelector('a.ed-button[href="#mission-pillars"]')?.classList.contains('motion-down-link'),
      stepsEntered: document.querySelector('.launch-steps')?.hasAttribute('data-motion-entered'),
      ctaHref: document.querySelector('.preview-cta a.preview-button')?.getAttribute('href'),
    }));
    const [mNew, mOld] = await Promise.all([mountState(pNew), mountState(pOld)]);

    await Promise.all([
      pNew.locator('a.ed-button[href="#mission-pillars"]').click(),
      pOld.locator('a.ed-button[href="#mission-pillars"]').click(),
    ]);
    await Promise.all([pNew.waitForTimeout(150), pOld.waitForTimeout(150)]);
    const hashState = (pg) => pg.evaluate(() => {
      const h = document.getElementById('mission-pillars');
      return {
        hash: window.location.hash,
        hasDestClass: h?.classList.contains('motion-destination'),
        hasSpotlight: h?.hasAttribute('data-motion-spotlight'),
        focusedId: document.activeElement?.id,
      };
    });
    const [hNew, hOld] = await Promise.all([hashState(pNew), hashState(pOld)]);

    const res = await fetch(`http://127.0.0.1:${newSrv.port}/my-story`);
    const checks = {
      mountMatch: JSON.stringify(mNew) === JSON.stringify(mOld) && mNew.hasDownClass && mNew.stepsEntered,
      hashClickMatch: JSON.stringify(hNew) === JSON.stringify(hOld) && hNew.hasSpotlight && hNew.focusedId === 'mission-pillars',
      internalLinkOk: res.status === 200,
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
