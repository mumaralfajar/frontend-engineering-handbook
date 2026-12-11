// File: src/server.mjs
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUBLIC_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
};

const port = Number(process.env.PORT ?? 3103);

const server = http.createServer((req, res) => {
  const pathname = new URL(req.url ?? '/', 'http://127.0.0.1').pathname;
  const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const resolved = resolve(PUBLIC_DIR, rel);
  const ext = extname(resolved);
  if (!resolved.startsWith(PUBLIC_DIR + sep) || !MIME[ext]) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  try {
    const body = readFileSync(resolved, 'utf8');
    res.writeHead(200, { 'Content-Type': MIME[ext], 'Cache-Control': 'no-cache' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Lab F02 berjalan di http://127.0.0.1:${port}`);
});
