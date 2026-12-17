import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { DIST_DIR, DEPLOY_DIR } from './lib/server.mjs';
import { ROUTES } from '../../src/data/routes.js';

const BUILT_PATHS = new Set(['/', '/my-story', '/books', '/mission', '/socials', '/articles', '/podcasts', '/press', '/youtube', '/business-development', '/personal-development', '/platforms', '/privacy-policy', '/terms-of-service', '/contact']);
const argRoute = process.argv[2];
const targets = ROUTES.filter((r) => (argRoute ? r.path === argRoute : BUILT_PATHS.has(r.path)));

const VOID_TAGS = new Set(['img', 'br', 'hr', 'input', 'meta', 'link', 'circle', 'ellipse', 'stop', 'path', 'rect', 'use', 'line', 'polyline', 'polygon']);

function canonicalize($, el, isDeploy = false, routePath = '/') {
  if (!el || el.length === 0) return '';
  const node = el[0];
  if (node.type === 'text') return node.data.replace(/\s+/g, ' ');
  if (node.type !== 'tag') return '';

  const attrs = { ...(node.attribs || {}) };
  delete attrs['data-discover'];
  if (node.name === 'option') delete attrs.selected;
  if (attrs.class === '') delete attrs.class;
  if (isDeploy) {
    if (attrs.href) {
      attrs.href = attrs.href
        .replace(/^\.\/index\.html(#.*)?$/, (_, hash = '') => `/${hash}`)
        .replace(/^\.\/([a-z0-9-]+)\.html(\?[^#]*)?(#.*)?$/, (_, p, q = '', hash = '') => `/${p}${q}${hash}`);
    }
    if (attrs.src) attrs.src = attrs.src.replace(/^\.\/assets\//, '/assets/');
    if (attrs.href) attrs.href = attrs.href.replace(/^\.\/assets\//, '/assets/');
    // Documented A2/C2 normalization: deploy <main> on / has no class, React <main> has class="home-page" to scope home-hero.css
    if (node.name === 'main' && routePath === '/') attrs.class = 'home-page';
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
    .map((c) => canonicalize($, $(c), isDeploy, routePath))
    .join('')
    .replace(/> </g, '><')
    .trim();
  return `${open}${children}</${node.name}>`;
}

let failures = 0;
for (const r of targets) {
  const distFile = r.path === '/' ? 'index.html' : `${r.path.slice(1)}.html`;
  const $dist = cheerio.load(fs.readFileSync(path.join(DIST_DIR, distFile), 'utf8'));
  const $deploy = cheerio.load(fs.readFileSync(path.join(DEPLOY_DIR, r.deployFile), 'utf8'));

  const distMain = canonicalize($dist, $dist('main'), false, r.path);
  const deployMain = canonicalize($deploy, $deploy('main'), true, r.path);
  const match = distMain === deployMain;
  if (!match) {
    failures++;
    for (let i = 0; i < Math.min(distMain.length, deployMain.length); i++) {
      if (distMain[i] !== deployMain[i]) {
        console.error(`First diff on ${r.path} at char ${i}:`);
        console.error('  deploy:', deployMain.slice(Math.max(0, i - 40), i + 80));
        console.error('  react :', distMain.slice(Math.max(0, i - 40), i + 80));
        break;
      }
    }
  }
  console.log(`${match ? 'PASS' : 'FAIL'} | ${r.path} | mainOuterHtmlMatch=${match} | distLen=${distMain.length} deployLen=${deployMain.length}`);
}

console.log('Allowlist: <main class="home-page"> on React / vs <main> on deploy/index.html (A2/C2 home-hero.css scoping)');
if (failures > 0) process.exit(1);
