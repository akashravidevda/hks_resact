import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { DIST_DIR, DEPLOY_DIR, startServer, stopServer, launchBrowser, withHardTimeout } from './lib/server.mjs';

const timer = withHardTimeout(90000);

// 0. Static SSR HTML checks (no hardcoded email in script/logs)
const $static = cheerio.load(fs.readFileSync(path.join(DIST_DIR, 'contact.html'), 'utf8'));
const $deploy = cheerio.load(fs.readFileSync(path.join(DEPLOY_DIR, 'contact.html'), 'utf8'));

const distFormAction = $static('#preview-inquiry').attr('action') || '';
const deployFormAction = $deploy('#preview-inquiry').attr('action') || '';

const staticChecks = {
  bodyClassMatch: $static('body').attr('class') === 'preview-frame',
  mainIdNull: $static('main').attr('id') === undefined,
  mainClassPreview: $static('main').attr('class') === 'preview-page',
  noSkipLink: $static('a.ed-skip, a.co-skip').length === 0,
  noRuntimeAttrs: $static('.motion-down-link, .motion-field-error, [aria-invalid], [aria-describedby]').length === 0,
  topicHiddenInSsr: $static('#inquiry-topic').attr('hidden') !== undefined && $static('#inquiry-topic').text().trim() === '',
  svgCount2: $static('main svg').length === 2,
  extCount1: $static('main a[href^="http"]').length === 1 && $static('main a[href^="http"]').attr('href') === 'https://rzp.io/rzp/IPZgTGU',
  mailtoCount2: $static('main a[href^="mailto:"]').length === 2,
  formActionMatch: distFormAction.startsWith('mailto:') && distFormAction === deployFormAction,
};
if (!Object.values(staticChecks).every(Boolean)) {
  console.error('FAIL | static SSR contact.html checks:', staticChecks);
  process.exit(1);
}

// Browser-level mailto: navigation blocker (never relies on page code alone)
const BLOCK_MAILTO = process.env.DISABLE_MAILTO_BLOCK !== '1';
async function installMailtoBlocker(context) {
  if (!BLOCK_MAILTO) {
    throw new Error('SAFETY ABORT: mailto browser-level block is disabled (DISABLE_MAILTO_BLOCK=1). Refusing to run submit test.');
  }
  await context.route(/^mailto:/i, (route) => route.abort());
  await context.addInitScript(() => {
    window.__blockedMailtoUrls = [];
    window.__mailtoBlockInstalled = true;
    if ('navigation' in window && window.navigation) {
      window.navigation.addEventListener('navigate', (event) => {
        const dest = event.destination?.url || '';
        if (/^mailto:/i.test(dest)) {
          event.preventDefault();
          window.__blockedMailtoUrls.push(dest);
        }
      });
    }
    document.addEventListener(
      'click',
      (event) => {
        const a = event.target?.closest?.('a[href^="mailto:"]');
        if (a) {
          event.preventDefault();
          window.__blockedMailtoUrls.push(a.href);
        }
      },
      true
    );
  });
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
    await installMailtoBlocker(ctxNew);
    await installMailtoBlocker(ctxOld);

    const pNew = await ctxNew.newPage();
    const pOld = await ctxOld.newPage();

    if (!mode.js) {
      await Promise.all([
        pNew.goto(`http://127.0.0.1:${newSrv.port}/contact?topic=AdmissionOS%20Demo`, { waitUntil: 'load' }),
        pOld.goto(`http://127.0.0.1:${oldSrv.port}/contact.html?topic=AdmissionOS%20Demo`, { waitUntil: 'load' }),
      ]);
      const noJsOk = await Promise.all([
        pNew.evaluate(() => document.getElementById('inquiry-topic')?.hidden === true),
        pOld.evaluate(() => document.getElementById('inquiry-topic')?.hidden === true),
      ]);
      if (!noJsOk.every(Boolean)) {
        failures++;
        console.error('FAIL | no-js topic should remain hidden');
      } else {
        console.log('PASS | mode=no-js | topicHidden=true');
      }
      await ctxNew.close();
      await ctxOld.close();
      continue;
    }

    await Promise.all([
      pNew.goto(`http://127.0.0.1:${newSrv.port}/contact?topic=AdmissionOS%20Demo`, { waitUntil: 'load' }),
      pOld.goto(`http://127.0.0.1:${oldSrv.port}/contact.html?topic=AdmissionOS%20Demo`, { waitUntil: 'load' }),
    ]);

    // Verify browser-level mailto blocker is active on both pages before any Submit click
    const [guardNew, guardOld] = await Promise.all([
      pNew.evaluate(() => window.__mailtoBlockInstalled === true),
      pOld.evaluate(() => window.__mailtoBlockInstalled === true),
    ]);
    if (!guardNew || !guardOld) {
      throw new Error('SAFETY ABORT: __mailtoBlockInstalled not active on page before Submit');
    }

    // 1. Check ?topic= prefill
    const topicCheck = (pg) => pg.evaluate(() => {
      const el = document.getElementById('inquiry-topic');
      return { hidden: el?.hidden, text: el?.textContent || '' };
    });
    const [tNew, tOld] = await Promise.all([topicCheck(pNew), topicCheck(pOld)]);
    const topicMatch = JSON.stringify(tNew) === JSON.stringify(tOld) && !tNew.hidden && tNew.text === 'Inquiry about AdmissionOS Demo';

    // 2. Check invalid -> aria-invalid + aria-describedby -> input clears error
    await Promise.all([
      pNew.locator('#preview-inquiry button[type="submit"]').click(),
      pOld.locator('#preview-inquiry button[type="submit"]').click(),
    ]);
    const invalidCheck = (pg) => pg.evaluate(() => {
      const nameInput = document.querySelector('#preview-inquiry input[name="name"]');
      const errSpan = document.getElementById('inquiry-error-name');
      return {
        ariaInvalid: nameInput?.getAttribute('aria-invalid'),
        ariaDescribedBy: nameInput?.getAttribute('aria-describedby'),
        spanVisible: errSpan ? !errSpan.hidden && errSpan.classList.contains('motion-field-error') && errSpan.textContent.length > 0 : false,
      };
    });
    const [iNew, iOld] = await Promise.all([invalidCheck(pNew), invalidCheck(pOld)]);
    const invalidMatch = JSON.stringify(iNew) === JSON.stringify(iOld) && iNew.ariaInvalid === 'true' && iNew.ariaDescribedBy === 'inquiry-error-name' && iNew.spanVisible;

    await Promise.all([
      pNew.locator('#preview-inquiry input[name="name"]').fill('Test User'),
      pOld.locator('#preview-inquiry input[name="name"]').fill('Test User'),
    ]);
    const clearedCheck = (pg) => pg.evaluate(() => {
      const nameInput = document.querySelector('#preview-inquiry input[name="name"]');
      const errSpan = document.getElementById('inquiry-error-name');
      return {
        ariaInvalid: nameInput?.getAttribute('aria-invalid'),
        ariaDescribedBy: nameInput?.getAttribute('aria-describedby'),
        spanHidden: errSpan?.hidden,
      };
    });
    const [cNew, cOld] = await Promise.all([clearedCheck(pNew), clearedCheck(pOld)]);
    const clearedMatch = JSON.stringify(cNew) === JSON.stringify(cOld) && cNew.ariaInvalid === null && cNew.ariaDescribedBy === null && cNew.spanHidden === true;

    // 3. Fill remaining required fields with dummy values & verify browser-level mailto: interception
    for (const [sel, val] of [
      ['#preview-inquiry input[name="email"]', 'test@example.com'],
      ['#preview-inquiry input[name="phone"]', '9999999999'],
      ['#preview-inquiry textarea[name="message"]', 'Need help with admissions.'],
    ]) {
      await pNew.locator(sel).fill(val);
      await pOld.locator(sel).fill(val);
    }

    await pNew.locator('#preview-inquiry button[type="submit"]').click();
    await pOld.locator('#preview-inquiry button[type="submit"]').click();

    await Promise.all([
      pNew.waitForFunction(() => (window.__blockedMailtoUrls || []).length === 1, null, { timeout: 5000 }),
      pOld.waitForFunction(() => (window.__blockedMailtoUrls || []).length === 1, null, { timeout: 5000 }),
    ]);

    const [urlNew, urlOld] = await Promise.all([
      pNew.evaluate(() => window.__blockedMailtoUrls[0]),
      pOld.evaluate(() => window.__blockedMailtoUrls[0]),
    ]);
    const qNew = urlNew.slice(urlNew.indexOf('?'));
    const qOld = urlOld.slice(urlOld.indexOf('?'));
    const submitMatch =
      urlNew.startsWith('mailto:') &&
      urlNew === urlOld &&
      qNew === qOld &&
      qNew.includes('subject=AdmissionOS%20Demo') &&
      qNew.includes('Test%20User');

    const ok = topicMatch && invalidMatch && clearedMatch && submitMatch;
    if (!ok) {
      failures++;
      console.error('FAIL | mode=normal', { topicMatch, invalidMatch, clearedMatch, submitMatch });
    } else {
      console.log('PASS | mode=normal |', { topicMatch, invalidMatch, clearedMatch, submitMatch, mailtoBlockedAtBrowser: true });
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
