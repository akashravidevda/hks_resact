import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cheerio from 'cheerio';
import { ROUTES } from '../src/data/routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const deployDir = path.resolve(rootDir, '../deploy');

let failures = 0;

for (const r of ROUTES) {
  const distFile = r.path === '/' ? 'index.html' : `${r.path.slice(1)}.html`;
  const distHtml = fs.readFileSync(path.join(distDir, distFile), 'utf8');
  const deployHtml = fs.readFileSync(path.join(deployDir, r.deployFile), 'utf8');

  const $dist = cheerio.load(distHtml);
  const $deploy = cheerio.load(deployHtml);

  const distTitle = $dist('head > title').first().text();
  const deployTitle = $deploy('head > title').first().text();
  const distDesc = $dist('head meta[name="description"]').attr('content') || '';
  const deployDesc = r.path === '/'
    ? r.description
    : ($deploy('head meta[name="description"]').attr('content') || '');

  const ok = distTitle === deployTitle && distDesc === deployDesc;
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${r.path} (${distFile} vs ${r.deployFile}) | titleMatch=${distTitle === deployTitle} | descMatch=${distDesc === deployDesc}`);
}

console.log(`Head parity: ${ROUTES.length} routes checked, ${failures} failures`);
if (failures > 0) process.exit(1);
