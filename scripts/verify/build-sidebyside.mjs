import fs from 'node:fs';
import path from 'node:path';
import { OUT_DIR } from './lib/server.mjs';
import { ROUTES } from '../../src/data/routes.js';

const SBS_DIR = path.join(OUT_DIR, 'sidebyside');
const targets = [...ROUTES.map((r) => r.path), '/404.html'];
const viewports = [1280, 375];

const statsMap = new Map();
for (const f of fs.readdirSync(OUT_DIR)) {
  if (f.startsWith('visual-') && f.endsWith('.json')) {
    const data = JSON.parse(fs.readFileSync(path.join(OUT_DIR, f), 'utf8'));
    for (const row of data.perRouteResults || []) {
      statsMap.set(`${row.run}:${row.vp}:${row.route}`, row);
    }
  }
}

const sections = [];
for (const vp of viewports) {
  for (const route of targets) {
    const slug = route === '/' ? 'home' : route.replace(/[/.]/g, '_');
    const row = statsMap.get(`normal:${vp}:${route}`);
    for (const part of ['header', 'footer']) {
      const pct = row ? (part === 'header' ? row.headerPct : row.footerPct) : 'N/A';
      const status = typeof pct === 'number' ? (pct <= 0.1 ? 'PASS' : 'FAIL') : 'PENDING';
      const deployImg = `sidebyside/${vp}_${slug}_${part}_deploy.png`;
      const reactImg = `sidebyside/${vp}_${slug}_${part}_react.png`;
      const diffImg = `sidebyside/${vp}_${slug}_${part}_diff.png`;
      if (!fs.existsSync(path.join(OUT_DIR, deployImg))) continue;

      sections.push(`
      <article class="card ${status.toLowerCase()}">
        <header>
          <strong>${route}</strong> — <span>${vp}px ${part}</span>
          <span class="badge ${status.toLowerCase()}">${status} (${pct}% diff)</span>
        </header>
        <div class="grid">
          <figure><figcaption>deploy/</figcaption><img src="${deployImg}" alt="deploy ${route} ${part}" /></figure>
          <figure><figcaption>HKS-React</figcaption><img src="${reactImg}" alt="react ${route} ${part}" /></figure>
          <figure><figcaption>pixelmatch diff</figcaption><img src="${diffImg}" alt="diff ${route} ${part}" /></figure>
        </div>
      </article>`);
    }
  }
}

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Phase 1 Visual Side-by-Side (Header &amp; Footer)</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 24px; background: #f8f6f2; color: #1f1b18; }
    h1 { margin: 0 0 16px; }
    .card { background: #fff; border: 1px solid #ddd; border-radius: 8px; padding: 14px; margin-bottom: 18px; }
    .card.fail { border-color: #c62828; }
    .card header { display: flex; gap: 12px; align-items: center; margin-bottom: 10px; }
    .badge { padding: 2px 8px; border-radius: 999px; font-size: 12px; font-weight: 700; }
    .badge.pass { background: #e8f5e9; color: #2e7d32; }
    .badge.fail { background: #ffebee; color: #c62828; }
    .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
    figure { margin: 0; }
    figcaption { font-size: 12px; color: #666; margin-bottom: 4px; }
    img { max-width: 100%; border: 1px solid #eee; display: block; background: #fff; }
  </style>
</head>
<body>
  <h1>Phase 1 Side-by-Side: deploy/ vs HKS-React (Header &amp; Footer)</h1>
  ${sections.join('\n')}
</body>
</html>`;

const outFile = path.join(OUT_DIR, 'side-by-side.html');
fs.writeFileSync(outFile, html, 'utf8');
console.log(`Wrote ${outFile} (${sections.length} comparisons)`);
