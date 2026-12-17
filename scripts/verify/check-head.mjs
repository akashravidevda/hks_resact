import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { DIST_DIR, DEPLOY_DIR } from './lib/server.mjs';
import { ROUTES } from '../../src/data/routes.js';

let failures = 0;
for (const r of ROUTES) {
  const distFile = r.path === '/' ? 'index.html' : `${r.path.slice(1)}.html`;
  const $dist = cheerio.load(fs.readFileSync(path.join(DIST_DIR, distFile), 'utf8'));
  const $deploy = cheerio.load(fs.readFileSync(path.join(DEPLOY_DIR, r.deployFile), 'utf8'));

  const distTitle = $dist('head > title').first().text();
  const deployTitle = $deploy('head > title').first().text();
  const distDesc = $dist('head > meta[name="description"]').attr('content') || '';
  const deployDesc = r.path === '/'
    ? r.description
    : ($deploy('head > meta[name="description"]').attr('content') || '');

  const ok = distTitle === deployTitle && distDesc === deployDesc;
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${r.path} | titleMatch=${distTitle === deployTitle} | descMatch=${distDesc === deployDesc}`);
}

console.log(`verify:head => ${ROUTES.length} routes checked, ${failures} failures`);
if (failures > 0) process.exit(1);
