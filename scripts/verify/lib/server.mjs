import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '../../..');
export const DIST_DIR = process.env.VERIFY_DIST_DIR ? path.resolve(process.env.VERIFY_DIST_DIR) : path.join(ROOT_DIR, 'dist');
export const DEPLOY_DIR = path.resolve(ROOT_DIR, '../deploy');
export const OUT_DIR = process.env.VERIFY_OUT_DIR ? path.resolve(process.env.VERIFY_OUT_DIR) : path.join(ROOT_DIR, 'verify-output');
export const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

export function getFreePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => resolve(p));
    });
    s.on('error', reject);
  });
}

export async function isPortFree(port) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once('error', () => resolve(false));
    s.once('listening', () => s.close(() => resolve(true)));
    s.listen(port, '127.0.0.1');
  });
}

export async function startServer(root) {
  const port = await getFreePort();
  const child = spawn(process.execPath, [path.join(ROOT_DIR, 'scripts/serve-dist.mjs'), root, String(port)], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const start = Date.now();
  while (Date.now() - start < 20000) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/`);
      if (r.status) return { port, child };
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  child.kill();
  throw new Error(`Timeout waiting for server on port ${port}`);
}

export async function stopServer({ child, port }) {
  child.kill();
  await new Promise((r) => setTimeout(r, 200));
  return isPortFree(port);
}

export async function launchBrowser() {
  return chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
}

export function withHardTimeout(ms = 90000) {
  return setTimeout(() => {
    console.error(`HARD_TIMEOUT_${ms}MS`);
    process.exit(1);
  }, ms);
}
