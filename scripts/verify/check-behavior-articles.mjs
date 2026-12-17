import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { DIST_DIR, DEPLOY_DIR, startServer, stopServer, launchBrowser, withHardTimeout } from './lib/server.mjs';

const timer = withHardTimeout(90000);

// 0. Static SSR HTML must preserve legacy no-js defaults
const $static = cheerio.load(fs.readFileSync(path.join(DIST_DIR, 'articles.html'), 'utf8'));
const staticChecks = {
  noMotionDownLink: $static('.motion-down-link').length === 0,
  funnelControlsHidden: $static('.funnel-controls').attr('hidden') !== undefined,
  funnelStage0: $static('[data-funnel]').attr('data-stage') === '0',
  filterLabelHidden: $static('label.article-filter').attr('hidden') !== undefined,
  topicButtonsHidden: $static('.launch-topic-buttons').attr('hidden') !== undefined,
  panelsNotHiddenInSsr: $static('[data-funnel-panel][hidden]').length === 0,
};
if (!Object.values(staticChecks).every(Boolean)) {
  console.error('FAIL | static SSR articles.html defaults:', staticChecks);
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
      pNew.goto(`http://127.0.0.1:${newSrv.port}/articles`, { waitUntil: 'load' }),
      pOld.goto(`http://127.0.0.1:${oldSrv.port}/articles.html`, { waitUntil: 'load' }),
    ]);
    await pNew.waitForFunction(() => document.querySelector('.funnel-controls')?.hidden === false, null, { timeout: 2000 });

    // 1. Funnel step clicks (0 -> 2 -> 3)
    const readFunnel = (pg) => pg.evaluate(() => ({
      stage: document.querySelector('[data-funnel]')?.getAttribute('data-stage'),
      pressed: [...document.querySelectorAll('[data-funnel-step]')].map((b) => b.getAttribute('aria-pressed')),
      activeShapes: [...document.querySelectorAll('[data-funnel-shape]')].map((g) => g.hasAttribute('data-active')),
      hiddenPanels: [...document.querySelectorAll('[data-funnel-panel]')].map((s) => s.hidden),
    }));

    const f0New = await readFunnel(pNew);
    const f0Old = await readFunnel(pOld);

    await Promise.all([pNew.click('[data-funnel-step="2"]'), pOld.click('[data-funnel-step="2"]')]);
    const f2New = await readFunnel(pNew);
    const f2Old = await readFunnel(pOld);

    await Promise.all([pNew.click('[data-funnel-step="3"]'), pOld.click('[data-funnel-step="3"]')]);
    const f3New = await readFunnel(pNew);
    const f3Old = await readFunnel(pOld);

    // 2. Article filter change: radio pills at 1280px, <select> at 375px
    const readFilter = (pg) => pg.evaluate(() => ({
      selectVal: document.querySelector('#preview-article-filter')?.value,
      statusText: document.querySelector('#article-filter-status')?.textContent,
      hiddenArticles: [...document.querySelectorAll('[data-article-topic]')].map((a) => a.hidden),
    }));

    await Promise.all([
      pNew.locator('.launch-topic-buttons input[value="Case Study"]').check(),
      pOld.locator('.launch-topic-buttons input[value="Case Study"]').check(),
    ]);
    const fl2New = await readFilter(pNew);
    const fl2Old = await readFilter(pOld);

    await Promise.all([pNew.setViewportSize({ width: 375, height: 800 }), pOld.setViewportSize({ width: 375, height: 800 })]);
    await Promise.all([
      pNew.selectOption('#preview-article-filter', 'Meta Ads'),
      pOld.selectOption('#preview-article-filter', 'Meta Ads'),
    ]);
    const fl1New = await readFilter(pNew);
    const fl1Old = await readFilter(pOld);
    await Promise.all([pNew.setViewportSize({ width: 1280, height: 800 }), pOld.setViewportSize({ width: 1280, height: 800 })]);

    // 3. Down-arrow + Hash spotlight (#article-library)
    await Promise.all([
      pNew.click('a.ed-button[href="#article-library"]'),
      pOld.click('a.ed-button[href="#article-library"]'),
    ]);
    await Promise.all([pNew.waitForTimeout(150), pOld.waitForTimeout(150)]);
    const hashState = (pg) => pg.evaluate(() => ({
      hasDownClass: document.querySelector('a.ed-button[href="#article-library"]')?.classList.contains('motion-down-link'),
      hasSpotlight: document.getElementById('article-library')?.hasAttribute('data-motion-spotlight'),
      focusedId: document.activeElement?.id,
    }));
    const [hNew, hOld] = await Promise.all([hashState(pNew), hashState(pOld)]);

    const checks = {
      funnel0Match: JSON.stringify(f0New) === JSON.stringify(f0Old),
      funnel2Match: JSON.stringify(f2New) === JSON.stringify(f2Old) && f2New.stage === '2',
      funnel3Match: JSON.stringify(f3New) === JSON.stringify(f3Old) && f3New.stage === '3',
      filter1Match: JSON.stringify(fl1New) === JSON.stringify(fl1Old) && fl1New.statusText === '1 article shown.',
      filter2Match: JSON.stringify(fl2New) === JSON.stringify(fl2Old) && fl2New.statusText === '1 article shown.',
      hashMatch: JSON.stringify(hNew) === JSON.stringify(hOld) && hNew.hasDownClass && hNew.hasSpotlight,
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
