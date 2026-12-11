// File: src/app-server.mjs
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CACHE_PRESETS, computeStrongEtag, isIfNoneMatchFresh } from './cache-etag.mjs';

const PUBLIC_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');

/**
 * Server statis ringan untuk menyajikan halaman HTML pada origin terpisah dari API.
 */
export function createAppServer() {
  const html = readFileSync(join(PUBLIC_DIR, 'index.html'), 'utf8');
  const etag = computeStrongEtag(html);

  return http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
      const headers = {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': CACHE_PRESETS.revalidateHtml,
        ETag: etag,
      };
      if (isIfNoneMatchFresh(req.headers, etag)) {
        res.writeHead(304, headers);
        res.end();
        return;
      }
      res.writeHead(200, headers);
      res.end(html);
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  });
}
