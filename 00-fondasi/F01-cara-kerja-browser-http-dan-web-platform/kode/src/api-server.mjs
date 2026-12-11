// File: src/api-server.mjs
import http from 'node:http';
import { CACHE_PRESETS, computeStrongEtag, isIfNoneMatchFresh } from './cache-etag.mjs';
import { buildPreflightHeaders, evaluateCors } from './cors-policy.mjs';
import { buildSetCookie } from './cookie-builder.mjs';

const DEFAULT_CATALOG = [
  { sku: 'NM-KOPI-01', name: 'Kopi Arabika Gayo 250g', priceIdr: 85000 },
  { sku: 'NM-BATIK-02', name: 'Syal Batik Tulis Pekalongan', priceIdr: 240000 },
];

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

/**
 * Membuat HTTP API server contoh untuk demo CORS, caching ETag/304, dan HttpOnly cookie.
 */
export function createApiServer({
  allowedOrigins = ['http://127.0.0.1:3101'],
  allowCredentials = true,
  secureCookies = false,
  catalog = DEFAULT_CATALOG,
} = {}) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const origin = req.headers.origin;

    if (req.method === 'OPTIONS') {
      const preflight = buildPreflightHeaders({
        origin,
        allowList: allowedOrigins,
        allowCredentials,
      });
      if (!preflight.allowed) {
        res.writeHead(403, { ...preflight.headers, 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ title: 'Origin ditolak oleh kebijakan CORS', origin }));
        return;
      }
      res.writeHead(204, preflight.headers);
      res.end();
      return;
    }

    const cors = evaluateCors({ origin, allowList: allowedOrigins, allowCredentials });
    if (!cors.allowed) {
      res.writeHead(403, { ...cors.headers, 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ title: 'Origin tidak berada di allow-list CORS', origin }));
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/catalog') {
      const body = JSON.stringify({ items: catalog });
      const etag = computeStrongEtag(body);
      const headers = {
        ...cors.headers,
        'Access-Control-Expose-Headers': 'ETag',
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': CACHE_PRESETS.revalidateHtml,
        ETag: etag,
      };

      if (isIfNoneMatchFresh(req.headers, etag)) {
        res.writeHead(304, headers);
        res.end();
        return;
      }

      res.writeHead(200, headers);
      res.end(body);
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/assets/app.a1b2c3.js') {
      const assetJs = 'console.info("Asset ber-hash di-cache immutable 1 tahun.");\n';
      res.writeHead(200, {
        ...cors.headers,
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': CACHE_PRESETS.immutableAsset,
        ETag: computeStrongEtag(assetJs),
      });
      res.end(assetJs);
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/session') {
      // Pada production HTTPS selalu gunakan secureCookies = true.
      const cookie = buildSetCookie({
        name: 'nm_sid',
        value: 'demo-session-token-fiktif',
        httpOnly: true,
        secure: secureCookies,
        sameSite: 'Lax',
        maxAgeSeconds: 3600,
      });
      res.writeHead(200, {
        ...cors.headers,
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': CACHE_PRESETS.noStorePrivate,
        'Set-Cookie': cookie,
      });
      res.end(JSON.stringify({ authenticated: true, role: 'CUSTOMER' }));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/orders') {
      try {
        const payload = await readJsonBody(req);
        res.writeHead(201, {
          ...cors.headers,
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': CACHE_PRESETS.noStorePrivate,
        });
        res.end(
          JSON.stringify({
            accepted: true,
            sku: payload.sku ?? 'NM-KOPI-01',
            idempotencyKey: req.headers['x-idempotency-key'] ?? null,
          }),
        );
      } catch {
        res.writeHead(400, {
          ...cors.headers,
          'Content-Type': 'application/problem+json; charset=utf-8',
        });
        res.end(JSON.stringify({ title: 'Payload JSON tidak valid', status: 400 }));
      }
      return;
    }

    res.writeHead(404, {
      ...cors.headers,
      'Content-Type': 'application/problem+json; charset=utf-8',
    });
    res.end(JSON.stringify({ title: 'Resource tidak ditemukan', status: 404 }));
  });
}
