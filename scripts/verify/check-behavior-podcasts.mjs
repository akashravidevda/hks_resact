import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { DIST_DIR, DEPLOY_DIR, startServer, stopServer, launchBrowser, withHardTimeout } from './lib/server.mjs';

const timer = withHardTimeout(90000);

// 0. Static SSR HTML must NOT contain motion-down-link
const $static = cheerio.load(fs.readFileSync(path.join(DIST_DIR, 'podcasts.html'), 'utf8'));
if ($static('.motion-down-link').length > 0) {
  console.error('FAIL | static SSR podcasts.html must not contain motion-down-link');
  process.exit(1);
}

const newSrv = await startServer(DIST_DIR);
const oldSrv = await startServer(DEPLOY_DIR);
const browser = await launchBrowser();
let failures = 0;

try {
  const ctxNew = await browser.newContext();
  const ctxOld = await browser.newContext();
  const pNew = await ctxNew.newPage();
  const pOld = await ctxOld.newPage();

  await Promise.all([
    pNew.goto(`http://127.0.0.1:${newSrv.port}/podcasts`, { waitUntil: 'load' }),
    pOld.goto(`http://127.0.0.1:${oldSrv.port}/podcasts.html`, { waitUntil: 'load' }),
  ]);
  await pNew.waitForFunction(() => document.querySelector('a.ed-button[href="#episodes-title"]')?.classList.contains('motion-down-link'), null, { timeout: 2000 });

  const inspect = (pg) => pg.evaluate(() => ({
    hasDownClass: document.querySelector('a.ed-button[href="#episodes-title"]')?.classList.contains('motion-down-link'),
    extLinks: Array.from(document.querySelectorAll('main a[href^="http"]')).map((a) => ({
      href: a.getAttribute('href'),
      target: a.getAttribute('target'),
      rel: a.getAttribute('rel'),
      ariaLabel: a.getAttribute('aria-label'),
    })),
  }));

  const [rNew, rOld] = await Promise.all([inspect(pNew), inspect(pOld)]);
  const ytRes = await fetch(`http://127.0.0.1:${newSrv.port}/youtube`);
  const ok = rNew.hasDownClass && rOld.hasDownClass && JSON.stringify(rNew.extLinks) === JSON.stringify(rOld.extLinks) && rNew.extLinks.length === 5 && ytRes.status === 200;
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'} | /podcasts | downClass=${rNew.hasDownClass} | extLinksMatch=${JSON.stringify(rNew.extLinks) === JSON.stringify(rOld.extLinks)} (${rNew.extLinks.length} links) | youtubeStatus=${ytRes.status}`);

  await ctxNew.close();
  await ctxOld.close();
} finally {
  clearTimeout(timer);
  await browser.close();
  await stopServer(newSrv);
  await stopServer(oldSrv);
}

if (failures > 0) process.exit(1);
