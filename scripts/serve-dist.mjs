import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootArg = process.argv[2] || path.resolve(__dirname, '../dist');
const portArg = Number(process.argv[3] || process.env.PORT || 4173);
const rootDir = path.resolve(rootArg);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.zip': 'application/zip',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

function sendFile(res, filePath, status = 200) {
  const ext = path.extname(filePath).toLowerCase();
  const stat = fs.statSync(filePath);
  res.writeHead(status, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
  });
  if (res.req.method === 'HEAD') return res.end();
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
  const pathname = decodeURIComponent(url.pathname);
  const search = url.search || '';

  if (pathname === '/index.html') {
    res.writeHead(301, { Location: '/' + search });
    return res.end();
  }
  if (pathname.endsWith('.html') && pathname !== '/404.html') {
    const clean = pathname.slice(0, -5) || '/';
    res.writeHead(301, { Location: clean + search });
    return res.end();
  }

  const candidate = path.join(rootDir, pathname === '/' ? 'index.html' : pathname);
  if (pathname !== '/' && candidate.startsWith(rootDir) && fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('403 Forbidden');
  }

  if (pathname.length > 1 && pathname.endsWith('/')) {
    res.writeHead(301, { Location: pathname.slice(0, -1) + search });
    return res.end();
  }

  if (candidate.startsWith(rootDir) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return sendFile(res, candidate, 200);
  }

  const flatHtml = candidate + '.html';
  if (flatHtml.startsWith(rootDir) && fs.existsSync(flatHtml) && fs.statSync(flatHtml).isFile()) {
    return sendFile(res, flatHtml, 200);
  }

  const notFound = path.join(rootDir, '404.html');
  if (fs.existsSync(notFound)) {
    return sendFile(res, notFound, 404);
  }
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('404 Not Found');
});

server.listen(portArg, '127.0.0.1', () => {
  console.log(`Serving ${rootDir} on http://127.0.0.1:${portArg}`);
});
