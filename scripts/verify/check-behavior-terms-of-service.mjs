import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { DIST_DIR, DEPLOY_DIR, startServer, stopServer, launchBrowser, withHardTimeout } from './lib/server.mjs';

const timer = withHardTimeout(90000);

// 0. Static SSR HTML checks against deploy/terms-of-service.html
const $static = cheerio.load(fs.readFileSync(path.join(DIST_DIR, 'terms-of-service.html'), 'utf8'));

const staticChecks = {
  bodyClassMatch: $static('body').attr('class') === 'preview-frame',
  mainIdNull: $static('main').attr('id') === undefined,
  mainClassPreview: $static('main').attr('class') === 'preview-page',
  noSkipLink: $static('a.ed-skip, a.co-skip').length === 0,
  noRuntimeAttrs: $static('.motion-down-link, [data-ready], [data-motion-engaged], [data-motion-entered]').length === 0,
  imgCount0: $static('main img').length === 0,
  svgCount0: $static('main svg').length === 0,
  formCount0: $static('main form').length === 0,
  extCount0: $static('main a[href^="http"]').length === 0,
  mailtoCount0: $static('main a[href^="mailto:"]').length === 0,
};
if (!Object.values(staticChecks).every(Boolean)) {
  console.error('FAIL | static SSR terms-of-service.html checks:', staticChecks);
  process.exit(1);
}

const newSrv = await startServer(DIST_DIR);
const oldSrv = await startServer(DEPLOY_DIR);
const browser = await launchBrowser();
let failures = 0;

try {
  for (const mode of [
    { name: 'normal', js: true },
    { name: 'no-js', js: false },
  ]) {
    const ctxNew = await browser.newContext({ javaScriptEnabled: mode.js });
    const ctxOld = await browser.newContext({ javaScriptEnabled: mode.js });
    const pNew = await ctxNew.newPage();
    const pOld = await ctxOld.newPage();

    await Promise.all([
      pNew.goto(`http://127.0.0.1:${newSrv.port}/terms-of-service`, { waitUntil: 'load' }),
      pOld.goto(`http://127.0.0.1:${oldSrv.port}/terms-of-service.html`, { waitUntil: 'load' }),
    ]);

    const inspect = (pg) => pg.evaluate(() => {
      const m = document.querySelector('main');
      return {
        bodyClass: document.body.className,
        mainId: m?.id || null,
        mainClass: m?.className || null,
        hasSkip: !!document.querySelector('a.ed-skip, a.co-skip'),
        imgCount: m?.querySelectorAll('img').length || 0,
        svgCount: m?.querySelectorAll('svg').length || 0,
        formCount: m?.querySelectorAll('form').length || 0,
        extCount: m?.querySelectorAll('a[href^="http"]').length || 0,
        mailtoCount: m?.querySelectorAll('a[href^="mailto:"]').length || 0,
        runtimeAttrs: m?.querySelectorAll('.motion-down-link, [data-ready], [data-motion-engaged], [data-motion-entered]').length || 0,
      };
    });

    const [rNew, rOld] = await Promise.all([inspect(pNew), inspect(pOld)]);
    const shellMatch =
      rNew.bodyClass === rOld.bodyClass &&
      rNew.mainId === null &&
      rOld.mainId === null &&
      rNew.mainClass === 'preview-page' &&
      rNew.mainClass === rOld.mainClass &&
      !rNew.hasSkip &&
      !rOld.hasSkip;
    const countsMatch =
      rNew.imgCount === 0 &&
      rNew.svgCount === 0 &&
      rNew.formCount === 0 &&
      rNew.extCount === 0 &&
      rNew.mailtoCount === 0 &&
      rNew.runtimeAttrs === 0;

    const ok = shellMatch && countsMatch;
    if (!ok) {
      failures++;
      console.error(`FAIL | mode=${mode.name}`, { shellMatch, countsMatch, rNew, rOld });
    } else {
      console.log(`PASS | mode=${mode.name} |`, { shellMatch, countsMatch });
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
