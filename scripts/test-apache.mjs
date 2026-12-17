import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');

function checkDocker() {
  const res = spawnSync('docker', ['info', '--format', '{{.ServerVersion}}'], {
    encoding: 'utf8',
    timeout: 15000,
  });
  if (res.status !== 0) {
    console.error('UNVERIFIED: Docker daemon unreachable:', (res.stderr || res.stdout || '').trim());
    process.exit(2);
  }
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => resolve(p));
    });
    s.on('error', reject);
  });
}

checkDocker();
const port = await getFreePort();
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hks-httpd-'));
const containerName = `hks-httpd-test-${process.pid}`;

const httpdConfAppend = `
LoadModule rewrite_module modules/mod_rewrite.so
<Directory "/usr/local/apache2/htdocs">
  AllowOverride All
  Options -Indexes +FollowSymLinks
  Require all granted
</Directory>
`;

try {
  fs.writeFileSync(path.join(tmpDir, 'extra.conf'), httpdConfAppend, 'utf8');
  execFileSync('docker', ['run', '-d', '--name', containerName, '-p', `${port}:80`, 'httpd:2.4'], { stdio: 'inherit', timeout: 60000 });
  execFileSync('docker', ['cp', `${distDir}/.`, `${containerName}:/usr/local/apache2/htdocs/`], { stdio: 'inherit', timeout: 60000 });
  execFileSync('docker', ['exec', containerName, 'sh', '-c', 'cat >> /usr/local/apache2/conf/httpd.conf'], {
    input: httpdConfAppend,
    stdio: ['pipe', 'inherit', 'inherit'],
  });
  execFileSync('docker', ['exec', containerName, 'apachectl', 'graceful'], { stdio: 'inherit' });
  await new Promise((r) => setTimeout(r, 1500));

  const tests = [
    { method: 'GET', path: '/', headers: { 'X-Forwarded-Proto': 'https' }, expect: 200 },
    { method: 'GET', path: '/index.html', headers: { 'X-Forwarded-Proto': 'https' }, expect: 301, loc: '/' },
    { method: 'GET', path: '/books', headers: { 'X-Forwarded-Proto': 'https' }, expect: 200 },
    { method: 'GET', path: '/books.html', headers: { 'X-Forwarded-Proto': 'https' }, expect: 301, loc: '/books' },
    { method: 'GET', path: '/books/', headers: { 'X-Forwarded-Proto': 'https' }, expect: 301, loc: '/books' },
    { method: 'GET', path: '/contact.html?topic=Foo', headers: { 'X-Forwarded-Proto': 'https' }, expect: 301, loc: '/contact?topic=Foo' },
    { method: 'GET', path: '/assets/', headers: { 'X-Forwarded-Proto': 'https' }, expect: 403 },
    { method: 'GET', path: '/assets/images/', headers: { 'X-Forwarded-Proto': 'https' }, expect: 403 },
    { method: 'GET', path: '/unknown-url-xyz', headers: { 'X-Forwarded-Proto': 'https' }, expect: 404 },
    { method: 'POST', path: '/contact.php', headers: {}, expect: 404 },
    { method: 'GET', path: '/', headers: {}, expect: 301 },
    { method: 'GET', path: '/robots.txt', headers: { 'X-Forwarded-Proto': 'https' }, expect: 200 },
    { method: 'GET', path: '/sitemap.xml', headers: { 'X-Forwarded-Proto': 'https' }, expect: 200 },
    { method: 'HEAD', path: '/assets/downloads/kiran-hajare-press-kit.zip', headers: { 'X-Forwarded-Proto': 'https' }, expect: 200 },
  ];

  let failures = 0;
  for (const t of tests) {
    const r = await fetch(`http://127.0.0.1:${port}${t.path}`, {
      method: t.method,
      headers: t.headers,
      redirect: 'manual',
    });
    const loc = r.headers.get('location') || '-';
    const ok = r.status === t.expect && (!t.loc || loc.endsWith(t.loc));
    if (!ok) failures++;
    console.log(`${ok ? 'PASS' : 'FAIL'} | ${t.method} ${t.path} => status=${r.status} (exp ${t.expect}) | Location=${loc}`);
  }
  if (failures > 0) process.exit(1);
} finally {
  spawnSync('docker', ['rm', '-f', containerName], { stdio: 'ignore' });
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
