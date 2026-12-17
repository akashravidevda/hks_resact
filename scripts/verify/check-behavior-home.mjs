import { DIST_DIR, DEPLOY_DIR, startServer, stopServer, launchBrowser, withHardTimeout } from './lib/server.mjs';

const timer = withHardTimeout(90000);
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
      pNew.goto(`http://127.0.0.1:${newSrv.port}/`, { waitUntil: 'load' }),
      pOld.goto(`http://127.0.0.1:${oldSrv.port}/`, { waitUntil: 'load' }),
    ]);

    // 1. Before scroll: .circuit-diagram must NOT have data-motion-entered
    const beforeScroll = (pg) => pg.evaluate(() => {
      const el = document.querySelector('.circuit-diagram');
      const cs = getComputedStyle(el);
      return { entered: el.hasAttribute('data-motion-entered'), opacity: cs.opacity, transform: cs.transform };
    });
    const [bNew, bOld] = await Promise.all([beforeScroll(pNew), beforeScroll(pOld)]);

    // 2. Scroll .circuit-diagram into view and wait for IntersectionObserver
    await Promise.all([
      pNew.locator('.circuit-diagram').scrollIntoViewIfNeeded(),
      pOld.locator('.circuit-diagram').scrollIntoViewIfNeeded(),
    ]);
    await Promise.all([pNew.waitForTimeout(150), pOld.waitForTimeout(150)]);
    const [aNew, aOld] = await Promise.all([beforeScroll(pNew), beforeScroll(pOld)]);

    // 3. FAQ open/close + data-motion-answered
    const faqTest = async (pg) => {
      const second = pg.locator('.faq-list details').nth(1);
      const beforeOpen = await second.evaluate((d) => ({ open: d.open, answered: d.hasAttribute('data-motion-answered') }));
      await second.locator('summary').click();
      const afterOpen = await second.evaluate((d) => ({ open: d.open, answered: d.hasAttribute('data-motion-answered') }));
      await second.locator('summary').click();
      const afterClose = await second.evaluate((d) => ({ open: d.open, answered: d.hasAttribute('data-motion-answered') }));
      return { beforeOpen, afterOpen, afterClose };
    };
    const [fNew, fOld] = await Promise.all([faqTest(pNew), faqTest(pOld)]);

    // 4. Keyboard tab order count in main + internal links resolution
    const tabMain = (pg) => pg.evaluate(() =>
      Array.from(document.querySelectorAll('main a, main button, main summary')).map((el) => `${el.tagName}:${el.textContent.trim().slice(0, 30)}`)
    );
    const [tNew, tOld] = await Promise.all([tabMain(pNew), tabMain(pOld)]);

    const allInternalLinks = await pNew.evaluate(() =>
      Array.from(document.querySelectorAll('header a[href^="/"], main a[href^="/"], footer a[href^="/"]')).map((a) => a.getAttribute('href'))
    );
    const uniqueLinks = [...new Set(allInternalLinks)];
    const linkStatuses = [];
    for (const href of uniqueLinks) {
      const res = await fetch(`http://127.0.0.1:${newSrv.port}${href}`);
      linkStatuses.push({ href, status: res.status });
    }
    const hashLinks = await pNew.evaluate(() =>
      Array.from(document.querySelectorAll('header a[href^="#"], main a[href^="#"], footer a[href^="#"]')).map((a) => a.getAttribute('href'))
    );
    let hashLinksOk = true;
    for (const h of hashLinks) {
      if (!document.getElementById?.(h.slice(1))) {
        const exists = await pNew.evaluate((id) => !!document.getElementById(id), h.slice(1));
        if (!exists) hashLinksOk = false;
      }
    }

    const checks = {
      beforeScrollMatch: JSON.stringify(bNew) === JSON.stringify(bOld) && !bNew.entered,
      afterScrollEnteredMatch: aNew.entered === aOld.entered && aNew.entered === true,
      faqMatch: JSON.stringify(fNew) === JSON.stringify(fOld) && fNew.afterOpen.open && fNew.afterOpen.answered && !fNew.afterClose.open,
      tabOrderMatch: JSON.stringify(tNew) === JSON.stringify(tOld),
      internalLinksOk: linkStatuses.every((l) => l.status === 200),
      hashLinksOk,
    };
    const ok = Object.values(checks).every(Boolean);
    if (!ok) failures++;
    console.log(`${ok ? 'PASS' : 'FAIL'} | reducedMotion=${reducedMotion} |`, checks, `| totalInternalLinks=${allInternalLinks.length} uniqueRoutes=${uniqueLinks.length} hashLinks=${hashLinks.length}`);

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
