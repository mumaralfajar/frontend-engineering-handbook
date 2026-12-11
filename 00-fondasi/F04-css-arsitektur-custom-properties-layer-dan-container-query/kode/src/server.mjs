// File: src/server.mjs
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { calculateSpecificity, resolveCascadeWinner } from './cascade-engine.mjs';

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

export function createArchitectureServer() {
  return http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url ?? '/', 'http://127.0.0.1');

    if (reqUrl.pathname === '/health') {
      sendJson(res, 200, { status: 'ok', module: 'F04', node: process.version });
      return;
    }

    if (reqUrl.pathname === '/api/specificity') {
      const selector = reqUrl.searchParams.get('selector') ?? '.card:where(.featured):has(> .badge)';
      try {
        const specificity = calculateSpecificity(selector);
        const demoCascade = resolveCascadeWinner(
          [
            { selector: '.btn.primary', layer: 'components', property: 'background', value: '#0f766e' },
            { selector: '.u-accent', layer: 'utilities', property: 'background', value: '#b91c1c' },
          ],
          ['reset', 'tokens', 'base', 'components', 'utilities'],
        );
        sendJson(res, 200, {
          selector,
          specificity,
          cascadeWinner: demoCascade.winner.selector,
          winnerLayer: demoCascade.winner.layer,
        });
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
  const port = Number(process.env.PORT ?? 3105);
  const server = createArchitectureServer();
  server.listen(port, '127.0.0.1', () => {
    console.log(`Lab Arsitektur CSS F04 berjalan di http://127.0.0.1:${port}`);
  });
}
