import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { DIST_DIR, DEPLOY_DIR } from './lib/server.mjs';
import { ROUTES } from '../../src/data/routes.js';

function canonicalize($, el) {
  if (!el || el.length === 0) return '';
  const node = el[0];
  if (node.type === 'text') return node.data.replace(/\s+/g, ' ');
  if (node.type !== 'tag') return '';

  const attrs = { ...(node.attribs || {}) };
  delete attrs['data-discover'];
  if (attrs.class === '') delete attrs.class;
  if (attrs.href) {
    attrs.href = attrs.href
      .replace(/^\.\/index\.html$/, '/')
      .replace(/^\.\/([a-z0-9-]+)\.html$/, '/$1');
  }
  if (attrs.src) {
    attrs.src = attrs.src.replace(/^\.\/assets\//, '/assets/');
  }

  const attrStr = Object.keys(attrs)
    .sort()
    .map((k) => (attrs[k] === '' ? k : `${k}="${attrs[k]}"`))
    .join(' ');
  const open = attrStr ? `<${node.name} ${attrStr}>` : `<${node.name}>`;
  const voidTags = new Set(['img', 'br', 'hr', 'input', 'meta', 'link']);
  if (voidTags.has(node.name)) return open;

  const children = $(node)
    .contents()
    .toArray()
    .map((c) => canonicalize($, $(c)))
    .join('')
    .replace(/> </g, '><')
    .trim();
  return `${open}${children}</${node.name}>`;
}

let failures = 0;
const diffs = [];

for (const r of ROUTES) {
  const distFile = r.path === '/' ? 'index.html' : `${r.path.slice(1)}.html`;
  const $dist = cheerio.load(fs.readFileSync(path.join(DIST_DIR, distFile), 'utf8'));
  const $deploy = cheerio.load(fs.readFileSync(path.join(DEPLOY_DIR, r.deployFile), 'utf8'));

  const htmlLangMatch = $dist('html').attr('lang') === $deploy('html').attr('lang');
  const bodyMatch = ($dist('body').attr('class') || '') === ($deploy('body').attr('class') || '');
  const mainIdMatch = ($dist('main').attr('id') || '') === ($deploy('main').attr('id') || '');
  const expectedMainClass = r.path === '/' ? 'home-page' : ($deploy('main').attr('class') || '');
  const mainClassMatch = ($dist('main').attr('class') || '') === expectedMainClass;

  const $distSkip = $dist('a.ed-skip, a.co-skip');
  const $deploySkip = $deploy('a.ed-skip, a.co-skip');
  const distSkip = $distSkip.length ? `${$distSkip.attr('class')}:${$distSkip.attr('href')}:${$distSkip.text().trim()}` : null;
  const deploySkip = $deploySkip.length ? `${$deploySkip.attr('class')}:${$deploySkip.attr('href')}:${$deploySkip.text().trim()}` : null;
  const skipMatch = distSkip === deploySkip;

  const headerMatch = canonicalize($dist, $dist('header.header')) === canonicalize($deploy, $deploy('header.header'));
  const footerMatch = canonicalize($dist, $dist('footer.site-footer')) === canonicalize($deploy, $deploy('footer.site-footer'));

  const ok = htmlLangMatch && bodyMatch && mainIdMatch && mainClassMatch && skipMatch && headerMatch && footerMatch;
  if (!ok) {
    failures++;
    diffs.push({ route: r.path, htmlLangMatch, bodyMatch, mainIdMatch, mainClassMatch, skipMatch, headerMatch, footerMatch });
  }
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${r.path} | lang=${htmlLangMatch} body=${bodyMatch} mainId=${mainIdMatch} mainClass=${mainClassMatch} skip=${skipMatch} header=${headerMatch} footer=${footerMatch}`);
}

if (diffs.length > 0) console.log('Shell diffs:', JSON.stringify(diffs, null, 2));
console.log(`verify:shell => ${ROUTES.length} routes checked, ${failures} failures`);
if (failures > 0) process.exit(1);
