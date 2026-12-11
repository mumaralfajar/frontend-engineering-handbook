// File: src/mock-api.mjs
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

export function createMockApiServer() {
  const flakyCounters = new Map();

  return http.createServer((req, res) => {
    const reqUrl = new URL(req.url ?? '/', 'http://127.0.0.1');

    if (reqUrl.pathname === '/health') {
      sendJson(res, 200, { status: 'ok', module: 'F08', node: process.version });
      return;
    }

    if (reqUrl.pathname === '/api/search') {
      const q = (reqUrl.searchParams.get('q') ?? '').trim();
      const rawDelay = reqUrl.searchParams.get('delay');
      const delayMs = rawDelay === null ? 0 : Number(rawDelay);
      if (!Number.isFinite(delayMs) || delayMs < 0 || delayMs > 5000) {
        sendJson(res, 400, { error: 'Parameter delay harus antara 0..5000 ms.' });
        return;
      }

      const timer = setTimeout(() => {
        if (!res.writableEnded) {
          sendJson(res, 200, {
            query: q,
            items: q ? [`Hasil ${q} #1`, `Hasil ${q} #2`] : [],
          });
        }
      }, delayMs);

      req.on('close', () => clearTimeout(timer));
      return;
    }

    if (reqUrl.pathname === '/api/flaky') {
      const key = reqUrl.searchParams.get('key') ?? 'default';
      const failTimesRaw = reqUrl.searchParams.get('failTimes');
      const failTimes = failTimesRaw === null ? 2 : Number(failTimesRaw);
      if (!Number.isInteger(failTimes) || failTimes < 0) {
        sendJson(res, 400, { error: 'failTimes harus bilangan bulat non-negatif.' });
        return;
      }

      const count = (flakyCounters.get(key) ?? 0) + 1;
      flakyCounters.set(key, count);

      if (count <= failTimes) {
        sendJson(res, 503, { error: 'Layanan sementara sibuk', attempt: count });
        return;
      }

      sendJson(res, 200, { recovered: true, attempt: count });
      return;
    }

    if (reqUrl.pathname.startsWith('/api/status/')) {
      const code = Number(reqUrl.pathname.slice('/api/status/'.length));
      if (!Number.isInteger(code) || code < 100 || code > 599) {
        sendJson(res, 400, { error: 'Kode status HTTP tidak valid.' });
        return;
      }
      sendJson(res, code, { statusCode: code });
      return;
    }

    sendJson(res, 404, { error: 'Endpoint tidak ditemukan.' });
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 3108);
  const server = createMockApiServer();
  server.listen(port, '127.0.0.1', () => {
    console.log(`Mock API server F08 aktif di http://127.0.0.1:${port}`);
  });
}
