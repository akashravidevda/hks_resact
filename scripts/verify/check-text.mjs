import { DIST_DIR, DEPLOY_DIR, startServer, stopServer, launchBrowser, withHardTimeout } from './lib/server.mjs';
import { ROUTES } from '../../src/data/routes.js';

const BUILT_PATHS = new Set(['/', '/my-story', '/books', '/mission', '/socials', '/articles', '/podcasts', '/press', '/youtube', '/business-development', '/personal-development', '/platforms', '/privacy-policy', '/terms-of-service', '/contact']);
const argRoute = process.argv[2];
const targets = ROUTES.filter((r) => (argRoute ? r.path === argRoute : BUILT_PATHS.has(r.path)));

const timer = withHardTimeout(90000);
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
    const pNew = await ctxNew.newPage();
    const pOld = await ctxOld.newPage();

    for (const r of targets) {
      const deployPath = r.path === '/' ? '/' : `/${r.deployFile}`;
      await Promise.all([
        pNew.goto(`http://127.0.0.1:${newSrv.port}${r.path}`, { waitUntil: 'load' }),
        pOld.goto(`http://127.0.0.1:${oldSrv.port}${deployPath}`, { waitUntil: 'load' }),
      ]);

      const extract = (pg) => pg.evaluate(() => {
        const main = document.querySelector('main');
        const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
        const nodes = [];
        let n;
        while ((n = walker.nextNode())) {
          const t = n.nodeValue.replace(/\s+/g, ' ').trim();
          if (t) nodes.push(t);
        }
        const joined = nodes.join(' ').replace(/\s+/g, ' ').trim();
        return { nodeCount: nodes.length, charCount: joined.length, text: joined, nodes };
      });

      const [rNew, rOld] = await Promise.all([extract(pNew), extract(pOld)]);
      const match = rNew.text === rOld.text;
      if (!match) {
        failures++;
        console.error(`FAIL | ${r.path} | ${mode.name} | text mismatch!`);
        const maxLen = Math.max(rNew.nodes.length, rOld.nodes.length);
        for (let i = 0; i < maxLen; i++) {
          if (rNew.nodes[i] !== rOld.nodes[i]) {
            console.error(`  diff node[${i}]: deploy=${JSON.stringify(rOld.nodes[i])} vs react=${JSON.stringify(rNew.nodes[i])}`);
            break;
          }
        }
      }
      console.log(`${match ? 'PASS' : 'FAIL'} | ${r.path} | ${mode.name} | nodes: react=${rNew.nodeCount} deploy=${rOld.nodeCount} | chars: react=${rNew.charCount} deploy=${rOld.charCount}`);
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
