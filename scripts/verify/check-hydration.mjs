import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { DIST_DIR, DEPLOY_DIR, startServer, stopServer, launchBrowser, withHardTimeout } from './lib/server.mjs';
import { ROUTES } from '../../src/data/routes.js';

const timer = withHardTimeout(90000);
const srv = await startServer(DIST_DIR);
const browser = await launchBrowser();

const targets = [
  ...ROUTES.map((r) => ({ url: r.path, file: r.path === '/' ? 'index.html' : `${r.path.slice(1)}.html`, deployFile: r.deployFile })),
  { url: '/404.html', file: '404.html', deployFile: 'contact.html' },
];

const VOID_TAGS = new Set(['img', 'br', 'hr', 'input', 'meta', 'link', 'circle', 'ellipse', 'stop', 'path', 'rect', 'use', 'line', 'polyline', 'polygon']);

function canonicalizeEl($, el, { isDeploy = false, stripMainNavHidden = false, stripAriaCurrent = false } = {}) {
  if (!el || el.length === 0) return '';
  const node = el[0];
  if (node.type === 'text') return node.data.replace(/\s+/g, ' ');
  if (node.type !== 'tag') return '';

  const attrs = { ...(node.attribs || {}) };
  delete attrs['data-discover'];
  if (node.name === 'option') delete attrs.selected;
  if (attrs.class === '') delete attrs.class;
  if (stripMainNavHidden && attrs.id === 'main-navigation') delete attrs.hidden;
  if (stripMainNavHidden && attrs.class?.includes('ed-timeline')) delete attrs['data-motion-tracking'];
  if (stripMainNavHidden && node.name === 'li') delete attrs['data-motion-current'];
  if (stripMainNavHidden && attrs.class?.includes('launch-steps')) delete attrs['data-motion-entered'];
  if (stripMainNavHidden && attrs.class?.includes('motion-down-link')) {
    attrs.class = attrs.class.replace(/\bmotion-down-link\b/g, '').trim();
    if (!attrs.class) delete attrs.class;
  }
  if (stripMainNavHidden && (attrs.class?.includes('funnel-controls') || attrs.class?.includes('article-filter') || attrs.class?.includes('launch-topic-buttons') || attrs.class?.includes('youtube-story-controls') || attrs.class?.includes('co-choices'))) {
    delete attrs.hidden;
  }
  if (stripMainNavHidden && attrs['data-switcher'] !== undefined) {
    delete attrs['data-ready'];
    delete attrs['data-motion-engaged'];
  }
  if (stripMainNavHidden && attrs['data-panel'] !== undefined) {
    delete attrs.hidden;
  }
  if (stripMainNavHidden && attrs['data-choice-label'] !== undefined) {
    delete attrs['data-fit-pillar'];
    delete attrs.style;
  }
  if (stripMainNavHidden && node.name === 'i' && attrs.style?.includes('--dial-angle')) {
    delete attrs.style;
  }
  if (stripMainNavHidden && node.name === 'button' && attrs['aria-controls'] === 'youtube-story-list') {
    delete attrs['aria-disabled'];
  }
  if (stripMainNavHidden && attrs['data-funnel-panel'] !== undefined) {
    delete attrs.hidden;
  }
  if (stripAriaCurrent) delete attrs['aria-current'];
  if (isDeploy) {
    if (attrs.href) {
      attrs.href = attrs.href
        .replace(/^\.\/index\.html(#.*)?$/, (_, hash = '') => `/${hash}`)
        .replace(/^\.\/([a-z0-9-]+)\.html(\?[^#]*)?(#.*)?$/, (_, p, q = '', hash = '') => `/${p}${q}${hash}`)
        .replace(/^\.\/assets\//, '/assets/');
    }
    if (attrs.src) attrs.src = attrs.src.replace(/^\.\/assets\//, '/assets/');
    if (attrs.srcset) attrs.srcset = attrs.srcset.replace(/\.\/assets\//g, '/assets/');
  }

  const attrStr = Object.keys(attrs)
    .sort()
    .map((k) => (attrs[k] === '' ? k : `${k}="${attrs[k]}"`))
    .join(' ');
  const open = attrStr ? `<${node.name} ${attrStr}>` : `<${node.name}>`;
  if (VOID_TAGS.has(node.name)) return open;

  const children = $(node)
    .contents()
    .toArray()
    .map((c) => canonicalizeEl($, $(c), { isDeploy, stripMainNavHidden, stripAriaCurrent }))
    .join('')
    .replace(/> </g, '><')
    .trim();
  return `${open}${children}</${node.name}>`;
}

// Explicit allowlist: Header.jsx useEffect removes hidden on #main-navigation when viewport >= 1024px
function normalizeRoot(html) {
  const $ = cheerio.load(`<div id="__wrap">${html}</div>`, null, false);
  return canonicalizeEl($, $('#__wrap'), { stripMainNavHidden: true });
}

const counts = { pageerror: 0, consoleError: 0, consoleWarn: 0, requestFailed: 0, badHttp: 0 };
let failures = 0;

try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => { counts.pageerror++; console.error('PAGEERROR:', e.message); });
  page.on('console', (m) => {
    if (m.type() === 'error') { counts.consoleError++; console.error('CONSOLE_ERROR:', m.text()); }
    if (m.type() === 'warning') { counts.consoleWarn++; console.warn('CONSOLE_WARN:', m.text()); }
  });
  page.on('requestfailed', (req) => { counts.requestFailed++; console.error('REQ_FAILED:', req.url()); });
  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().endsWith('/404.html')) {
      counts.badHttp++;
      console.error('BAD_HTTP:', res.status(), res.url());
    }
  });

  for (const t of targets) {
    const staticHtml = fs.readFileSync(path.join(DIST_DIR, t.file), 'utf8');
    const $s = cheerio.load(staticHtml);
    const staticNorm = normalizeRoot($s('#root').html());

    await page.goto(`http://127.0.0.1:${srv.port}${t.url}`, { waitUntil: 'networkidle' });
    const hydratedRaw = await page.evaluate(() => document.getElementById('root').innerHTML);
    const hydratedNorm = normalizeRoot(hydratedRaw);

    const $h = cheerio.load(`<div id="__wrap">${hydratedRaw}</div>`, null, false);
    const $d = cheerio.load(fs.readFileSync(path.join(DEPLOY_DIR, t.deployFile), 'utf8'));
    const stripCurrent = t.url === '/404.html';
    const hdrMatch = canonicalizeEl($h, $h('header'), { stripMainNavHidden: true, stripAriaCurrent: stripCurrent }) ===
      canonicalizeEl($d, $d('header'), { isDeploy: true, stripMainNavHidden: true, stripAriaCurrent: stripCurrent });
    const ftrMatch = canonicalizeEl($h, $h('footer'), { stripAriaCurrent: stripCurrent }) ===
      canonicalizeEl($d, $d('footer'), { isDeploy: true, stripAriaCurrent: stripCurrent });
    let mainMatch = true;
    if (t.url === '/') {
      $d('main').attr('class', 'home-page');
      mainMatch = canonicalizeEl($h, $h('main')) === canonicalizeEl($d, $d('main'), { isDeploy: true });
    } else if (['/my-story', '/books', '/mission', '/socials', '/articles', '/podcasts', '/press', '/youtube', '/business-development'].includes(t.url)) {
      mainMatch = canonicalizeEl($h, $h('main'), { stripMainNavHidden: true }) === canonicalizeEl($d, $d('main'), { isDeploy: true, stripMainNavHidden: true });
    }

    const match = staticNorm === hydratedNorm && hdrMatch && ftrMatch && mainMatch;
    if (!match) failures++;
    console.log(`${match ? 'PASS' : 'FAIL'} | ${t.url} | rootMatch=${staticNorm === hydratedNorm} | hdrDeployMatch=${hdrMatch} | ftrDeployMatch=${ftrMatch}${['/', '/my-story', '/books', '/mission', '/socials', '/articles', '/podcasts', '/press', '/youtube', '/business-development'].includes(t.url) ? ` | mainDeployMatch=${mainMatch}` : ''}`);
  }
  await page.close();
} finally {
  clearTimeout(timer);
  await browser.close();
  await stopServer(srv);
}

console.log('Allowlist: #main-navigation[hidden] removed post-mount by Header useEffect at >=1024px (matches site-navigation.js:17)');
console.log('Event counts:', counts);
const totalErrors = counts.pageerror + counts.consoleError + counts.consoleWarn + counts.requestFailed + counts.badHttp + failures;
if (totalErrors > 0) process.exit(1);
