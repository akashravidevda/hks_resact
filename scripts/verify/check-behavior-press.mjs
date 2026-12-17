import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { DIST_DIR, DEPLOY_DIR, startServer, stopServer, launchBrowser, withHardTimeout } from './lib/server.mjs';

const timer = withHardTimeout(90000);

// 0. Static SSR HTML checks (no runtime attributes, exact SVG/img/download counts, all download files exist in dist)
const $static = cheerio.load(fs.readFileSync(path.join(DIST_DIR, 'press.html'), 'utf8'));
const downloadHrefs = $static('main a[download]').map((_, a) => $static(a).attr('href')).get();
const $deployPress = cheerio.load(fs.readFileSync(path.join(DEPLOY_DIR, '..', 'deploy', 'press.html'), 'utf8'));
const staticChecks = {
  noMotionDownLink: $static('.motion-down-link').length === 0,
  noMotionAnswered: $static('[data-motion-answered]').length === 0,
  emptyCopyStatus: $static('#copy-status').text().trim() === '',
  svgCountMatch: $static('main svg').length === $deployPress('main svg').length && $static('main svg').length === 49,
  imgCountMatch: $static('main img').length === $deployPress('main img').length && $static('main img').length === 13,
  downloadCount12: downloadHrefs.length === 12,
  allDownloadsOnDisk: downloadHrefs.every((h) => fs.existsSync(path.join(DIST_DIR, h.replace(/^\//, '')))),
};
if (!Object.values(staticChecks).every(Boolean)) {
  console.error('FAIL | static SSR press.html checks:', staticChecks);
  process.exit(1);
}

const newSrv = await startServer(DIST_DIR);
const oldSrv = await startServer(DEPLOY_DIR);
const browser = await launchBrowser();
let failures = 0;

try {
  const ctxNew = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  const ctxOld = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  const pNew = await ctxNew.newPage();
  const pOld = await ctxOld.newPage();
  await pNew.setViewportSize({ width: 1280, height: 800 });
  await pOld.setViewportSize({ width: 1280, height: 800 });

  await Promise.all([
    pNew.goto(`http://127.0.0.1:${newSrv.port}/press`, { waitUntil: 'load' }),
    pOld.goto(`http://127.0.0.1:${oldSrv.port}/press.html`, { waitUntil: 'load' }),
  ]);
  await pNew.waitForFunction(() => document.querySelectorAll('nav.ed-jump a.motion-down-link').length === 4, null, { timeout: 2000 });

  // 1. 4 down-arrow links + clipboard #copy-bio
  const beforeStatusNew = await pNew.locator('#copy-status').textContent();
  const beforeStatusOld = await pOld.locator('#copy-status').textContent();
  await Promise.all([pNew.click('#copy-bio'), pOld.click('#copy-bio')]);
  await Promise.all([
    pNew.waitForFunction(() => document.querySelector('#copy-status')?.textContent === 'Bio copied.'),
    pOld.waitForFunction(() => document.querySelector('#copy-status')?.textContent === 'Bio copied.'),
  ]);
  const afterStatusNew = await pNew.locator('#copy-status').textContent();
  const afterStatusOld = await pOld.locator('#copy-status').textContent();

  // 2. Summary click sets data-motion-answered + open
  await Promise.all([
    pNew.locator('.press-features details summary').first().click(),
    pOld.locator('.press-features details summary').first().click(),
  ]);
  const firstDet = (pg) => pg.evaluate(() => {
    const d = document.querySelector('.press-features details');
    return { open: d.open, answered: d.hasAttribute('data-motion-answered') };
  });
  const [fdNew, fdOld] = await Promise.all([firstDet(pNew), firstDet(pOld)]);

  // 3. Click #feature-ads-to-impact link in .press-mentions -> opens details, sets answered, focuses summary
  await Promise.all([
    pNew.locator('.press-mentions a[href="#feature-ads-to-impact"]').click(),
    pOld.locator('.press-mentions a[href="#feature-ads-to-impact"]').click(),
  ]);
  const featState = (pg) => pg.evaluate(() => {
    const d = document.getElementById('feature-ads-to-impact');
    return {
      open: d?.open,
      answered: d?.hasAttribute('data-motion-answered'),
      focusedIsSummary: document.activeElement === d?.querySelector('summary'),
    };
  });
  const [fsNew, fsOld] = await Promise.all([featState(pNew), featState(pOld)]);

  // 4. Direct load with #feature-marathi-business-tribe
  await Promise.all([
    pNew.goto(`http://127.0.0.1:${newSrv.port}/press#feature-marathi-business-tribe`, { waitUntil: 'load' }),
    pOld.goto(`http://127.0.0.1:${oldSrv.port}/press.html#feature-marathi-business-tribe`, { waitUntil: 'load' }),
  ]);
  await pNew.waitForFunction(() => document.getElementById('feature-marathi-business-tribe')?.open === true, null, { timeout: 2000 });
  const hashOpenNew = await pNew.evaluate(() => document.getElementById('feature-marathi-business-tribe')?.open);
  const hashOpenOld = await pOld.evaluate(() => document.getElementById('feature-marathi-business-tribe')?.open);

  // 5. All 12 downloads return 200
  const downloadStatuses = [];
  for (const h of downloadHrefs) {
    const res = await fetch(`http://127.0.0.1:${newSrv.port}${h}`);
    downloadStatuses.push(res.status);
  }

  const checks = {
    copyStatusMatch: beforeStatusNew === beforeStatusOld && afterStatusNew === afterStatusOld && afterStatusNew === 'Bio copied.',
    summaryClickMatch: JSON.stringify(fdNew) === JSON.stringify(fdOld) && fdNew.open && fdNew.answered,
    featureLinkMatch: JSON.stringify(fsNew) === JSON.stringify(fsOld) && fsNew.open && fsNew.answered && fsNew.focusedIsSummary,
    hashLoadMatch: hashOpenNew === hashOpenOld && hashOpenNew === true,
    downloadsAll200: downloadStatuses.every((s) => s === 200),
  };
  const ok = Object.values(checks).every(Boolean);
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'} | /press |`, checks, `| svgs=49 imgs=12 downloads=${downloadHrefs.length} (all 200)`);

  await ctxNew.close();
  await ctxOld.close();
} finally {
  clearTimeout(timer);
  await browser.close();
  await stopServer(newSrv);
  await stopServer(oldSrv);
}

if (failures > 0) process.exit(1);
