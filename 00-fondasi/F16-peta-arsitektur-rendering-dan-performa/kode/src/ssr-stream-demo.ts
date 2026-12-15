// File: src/ssr-stream-demo.ts
import http from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';

export interface DemoServerOptions {
  readonly shellDelayMs?: number;
  readonly blockingDataDelayMs?: number;
}

export function createRenderingDemoServer({
  shellDelayMs = 15,
  blockingDataDelayMs = 70,
}: DemoServerOptions = {}) {
  return http.createServer(async (req, res) => {
    try {
      const normalizedTarget = (req.url ?? '/').replace(/^\/+/, '/');
      const reqUrl = new URL(normalizedTarget, 'http://127.0.0.1');

      if (reqUrl.pathname === '/csr' && req.method === 'GET') {
        await delay(shellDelayMs);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(
          '<!doctype html><html><body><div id="app">Memuat data...</div><script type="module" src="/app.js"></script></body></html>',
        );
        return;
      }

      if (reqUrl.pathname === '/ssr' && req.method === 'GET') {
        await delay(shellDelayMs + blockingDataDelayMs);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(
          '<!doctype html><html><body><header>NusaMarket</header><main><h1>Katalog</h1><section data-section="ulasan">Ulasan Terverifikasi</section></main></body></html>',
        );
        return;
      }

      if (reqUrl.pathname === '/stream' && req.method === 'GET') {
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Transfer-Encoding': 'chunked',
        });
        await delay(shellDelayMs);
        res.write(
          '<!doctype html><html><body><header>NusaMarket</header><main><h1>Katalog</h1><div id="slot-ulasan">Memuat ulasan...</div>',
        );
        await delay(blockingDataDelayMs);
        res.write('<section data-section="ulasan">Ulasan Terverifikasi</section></main></body></html>');
        res.end();
        return;
      }

      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Rute tidak ditemukan');
    } catch {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Kesalahan server internal');
      } else {
        res.end();
      }
    }
  });
}
