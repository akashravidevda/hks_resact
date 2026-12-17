import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as cheerio from 'cheerio';
import { ROUTES } from '../src/data/routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const ssrDir = path.join(rootDir, 'dist-ssr');

const template = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
const serverEntry = await import(pathToFileURL(path.join(ssrDir, 'entry-server.js')).href);

const ALL_TARGETS = [
  ...ROUTES.map((r) => ({ path: r.path, bodyClass: r.bodyClass })),
  { path: '/404', bodyClass: 'preview-frame' },
];

for (const target of ALL_TARGETS) {
  const { html } = serverEntry.render(target.path);

  // Parse rendered fragment with cheerio (htmlparser2/parse5) instead of regex surgery
  const $frag = cheerio.load(html, null, false);
  const headTags = [];
  $frag('title, meta, link, script[type="application/ld+json"]').each((_, el) => {
    if ($frag(el).closest('svg').length > 0) return;
    headTags.push($frag.html(el));
    $frag(el).remove();
  });

  const cleanHtml = $frag.html();
  let page = template
    .replace('<!--app-head-->', headTags.join('\n  '))
    .replace('<div id="root"><!--app-html--></div>', `<div id="root">${cleanHtml}</div>`);

  if (target.bodyClass) {
    page = page.replace('<body>', `<body class="${target.bodyClass}">`);
  }

  const outFile = target.path === '/'
    ? path.join(distDir, 'index.html')
    : path.join(distDir, `${target.path.slice(1)}.html`);

  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, page, 'utf8');
  console.log(`Prerendered ${target.path} -> ${path.relative(rootDir, outFile)}`);
}

fs.rmSync(ssrDir, { recursive: true, force: true });
