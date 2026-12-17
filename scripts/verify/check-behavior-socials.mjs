import { DIST_DIR, DEPLOY_DIR, startServer, stopServer, launchBrowser, withHardTimeout } from './lib/server.mjs';

const timer = withHardTimeout(90000);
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
    pNew.goto(`http://127.0.0.1:${newSrv.port}/socials`, { waitUntil: 'load' }),
    pOld.goto(`http://127.0.0.1:${oldSrv.port}/socials.html`, { waitUntil: 'load' }),
  ]);

  const inspect = (pg) => pg.evaluate(() => {
    const main = document.querySelector('main');
    const links = Array.from(document.querySelectorAll('.social-grid a.preview-button')).map((a) => ({
      href: a.getAttribute('href'),
      target: a.getAttribute('target'),
      rel: a.getAttribute('rel'),
      text: a.textContent.replace(/\s+/g, ' ').trim(),
    }));
    return {
      bodyClass: document.body.className,
      mainId: main?.getAttribute('id') ?? null,
      mainClass: main?.className ?? null,
      hasSkipLink: !!document.querySelector('a.ed-skip'),
      links,
    };
  });

  const [rNew, rOld] = await Promise.all([inspect(pNew), inspect(pOld)]);
  const shellMatch =
    rNew.bodyClass === rOld.bodyClass &&
    rNew.mainId === null &&
    rOld.mainId === null &&
    rNew.mainClass === 'preview-page' &&
    rOld.mainClass === 'preview-page' &&
    rNew.hasSkipLink === false &&
    rOld.hasSkipLink === false;
  const linksMatch = JSON.stringify(rNew.links) === JSON.stringify(rOld.links) && rNew.links.length === 4;

  if (!shellMatch || !linksMatch) failures++;
  console.log(`${shellMatch && linksMatch ? 'PASS' : 'FAIL'} | /socials | shellMatch=${shellMatch} (mainId=${rNew.mainId}, mainClass=${rNew.mainClass}) | externalLinksMatch=${linksMatch} (${rNew.links.length} links)`);

  await ctxNew.close();
  await ctxOld.close();
} finally {
  clearTimeout(timer);
  await browser.close();
  await stopServer(newSrv);
  await stopServer(oldSrv);
}

if (failures > 0) process.exit(1);
