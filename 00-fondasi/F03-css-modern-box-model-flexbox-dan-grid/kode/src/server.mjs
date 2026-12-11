// File: src/server.mjs
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeGridTracks, evaluateClamp } from './css-layout-analyzer.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data, null, 2));
}

export function createLayoutServer() {
  return http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url ?? '/', 'http://127.0.0.1');

    if (reqUrl.pathname === '/health') {
      sendJson(res, 200, { status: 'ok', module: 'F03', node: process.version });
      return;
    }

    if (reqUrl.pathname === '/api/layout-metrics') {
      const rawWidth = reqUrl.searchParams.get('width');
      const rawItems = reqUrl.searchParams.get('items');
      const containerWidthPx = rawWidth === null ? 960 : Number(rawWidth);
      const itemCount = rawItems === null ? 2 : Number(rawItems);

      try {
        if (!Number.isFinite(containerWidthPx) || containerWidthPx < 0) {
          throw new RangeError('Parameter query width tidak valid.');
        }
        const clampSample = evaluateClamp({
          minPx: 18,
          preferredBasePx: 14,
          preferredVw: 1.5,
          maxPx: 32,
          viewportWidthPx: containerWidthPx,
        });

        const autoFit = analyzeGridTracks({
          containerWidthPx,
          minTrackPx: 260,
          gapPx: 16,
          mode: 'auto-fit',
          itemCount,
        });
        const autoFill = analyzeGridTracks({
          containerWidthPx,
          minTrackPx: 260,
          gapPx: 16,
          mode: 'auto-fill',
          itemCount,
        });
        sendJson(res, 200, { clampSample, autoFit, autoFill });
      } catch (err) {
        sendJson(res, 400, { error: err.message });
      }
      return;
    }

    const relPath = reqUrl.pathname === '/' ? 'index.html' : reqUrl.pathname.replace(/^\/+/, '');
    const resolved = path.resolve(PUBLIC_DIR, relPath);
    if (!resolved.startsWith(PUBLIC_DIR + path.sep)) {
      sendJson(res, 403, { error: 'Forbidden' });
      return;
    }

    try {
      const content = await fs.readFile(resolved);
      const ext = path.extname(resolved);
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream',
      });
      res.end(content);
    } catch {
      sendJson(res, 404, { error: 'Berkas tidak ditemukan' });
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 3104);
  const server = createLayoutServer();
  server.listen(port, '127.0.0.1', () => {
    console.log(`Lab CSS Layout F03 berjalan di http://127.0.0.1:${port}`);
  });
}
