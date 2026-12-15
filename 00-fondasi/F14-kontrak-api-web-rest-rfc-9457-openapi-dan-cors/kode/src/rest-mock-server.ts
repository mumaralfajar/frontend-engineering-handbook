// File: src/rest-mock-server.ts
import { createHash } from 'node:crypto';
import http from 'node:http';
import type { components } from './generated/api-schema.d.ts';

type OrderDto = components['schemas']['OrderDto'];
type ProblemDetails = components['schemas']['ProblemDetails'];

interface StoredIdempotencyRecord {
  readonly payloadHash: string;
  readonly statusCode: number;
  readonly body: string;
}

function sendJson(
  res: http.ServerResponse,
  statusCode: number,
  payload: unknown,
  extraHeaders: Record<string, string> = {},
): void {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

function sendProblem(res: http.ServerResponse, problem: ProblemDetails): void {
  res.writeHead(problem.status, {
    'Content-Type': 'application/problem+json; charset=utf-8',
  });
  res.end(JSON.stringify(problem));
}

async function readJsonBody(req: http.IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  if (text.trim().length === 0) return {};
  return JSON.parse(text) as unknown;
}

function hashCanonical(value: { readonly customer_name: string; readonly total_idr: number }): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

export function createApiContractServer({
  allowedOrigins = ['https://nusamarket.test', 'http://localhost:5173'],
}: { readonly allowedOrigins?: readonly string[] } = {}) {
  const allowSet = new Set(allowedOrigins);
  const idempotencyStore = new Map<string, StoredIdempotencyRecord>();
  const orders: OrderDto[] = [
    {
      order_id: 'ORD-0001',
      customer_name: 'Siti Rahma',
      total_idr: 150_000,
      created_at_utc: '2026-05-01T02:00:00Z',
      status: 'paid',
    },
    {
      order_id: 'ORD-0002',
      customer_name: 'Budi Santoso',
      total_idr: 275_000,
      created_at_utc: '2026-05-01T03:30:00Z',
      status: 'pending',
    },
    {
      order_id: 'ORD-0003',
      customer_name: 'Adi Pratama',
      total_idr: 85_000,
      created_at_utc: '2026-05-01T05:15:00Z',
      status: 'paid',
    },
  ];

  return http.createServer(async (req, res) => {
    try {
      res.setHeader('Vary', 'Origin');
      const reqOrigin = req.headers.origin;
      if (typeof reqOrigin === 'string' && allowSet.has(reqOrigin)) {
        res.setHeader('Access-Control-Allow-Origin', reqOrigin);
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Idempotency-Key');
      }

      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      const normalizedTarget = (req.url ?? '/').replace(/^\/+/, '/');
      const reqUrl = new URL(normalizedTarget, 'http://127.0.0.1');

      if (reqUrl.pathname === '/orders' && req.method === 'GET') {
        const rawLimit = Number(reqUrl.searchParams.get('limit') ?? '2');
        const limit = Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 50 ? rawLimit : 2;
        const cursorParam = reqUrl.searchParams.get('cursor');

        let startIdx = 0;
        if (cursorParam !== null && cursorParam.length > 0) {
          const decoded = Buffer.from(cursorParam, 'base64url').toString('utf8');
          const lastIdIdx = orders.findIndex((o) => o.order_id === decoded);
          if (lastIdIdx === -1) {
            sendProblem(res, {
              type: 'https://nusamarket.test/problems/invalid-cursor',
              title: 'Cursor tidak valid',
              status: 400,
              detail: 'Parameter cursor tidak ditemukan pada urutan pesanan.',
              instance: '/orders',
            });
            return;
          }
          startIdx = lastIdIdx + 1;
        }

        const pageItems = orders.slice(startIdx, startIdx + limit);
        const hasMore = startIdx + limit < orders.length;
        const lastItem = pageItems[pageItems.length - 1];
        const nextCursor =
          hasMore && lastItem !== undefined
            ? Buffer.from(lastItem.order_id, 'utf8').toString('base64url')
            : null;

        sendJson(res, 200, { items: pageItems, next_cursor: nextCursor });
        return;
      }

      if (reqUrl.pathname === '/orders' && req.method === 'POST') {
        const idemKeyHeader = req.headers['idempotency-key'];
        const idemKey = typeof idemKeyHeader === 'string' ? idemKeyHeader.trim() : '';
        if (idemKey.length === 0) {
          sendProblem(res, {
            type: 'https://nusamarket.test/problems/missing-idempotency-key',
            title: 'Header Idempotency-Key wajib disertakan',
            status: 400,
            detail: 'Kirim UUID unik pada header Idempotency-Key untuk mencegah duplikasi order.',
            instance: '/orders',
          });
          return;
        }

        let body: unknown;
        try {
          body = await readJsonBody(req);
        } catch {
          sendProblem(res, {
            type: 'https://nusamarket.test/problems/invalid-json',
            title: 'Body JSON tidak valid',
            status: 400,
            instance: '/orders',
          });
          return;
        }

        if (typeof body !== 'object' || body === null || Array.isArray(body)) {
          sendProblem(res, {
            type: 'https://nusamarket.test/problems/validation-failed',
            title: 'Validasi pesanan gagal',
            status: 422,
            detail: 'Body request wajib berupa objek JSON.',
            instance: '/orders',
          });
          return;
        }

        const rec = body as Record<string, unknown>;
        const violations: Array<{ field: string; message: string }> = [];
        if (typeof rec.customer_name !== 'string' || rec.customer_name.trim().length < 2) {
          violations.push({ field: 'customer_name', message: 'Nama pelanggan minimal 2 karakter.' });
        }
        if (typeof rec.total_idr !== 'number' || !Number.isSafeInteger(rec.total_idr) || rec.total_idr <= 0) {
          violations.push({ field: 'total_idr', message: 'Nominal total_idr wajib integer Rupiah > 0.' });
        }

        if (violations.length > 0) {
          sendProblem(res, {
            type: 'https://nusamarket.test/problems/validation-failed',
            title: 'Validasi pesanan gagal',
            status: 422,
            detail: 'Periksa kembali field pesanan yang dikirim.',
            instance: '/orders',
            errors: violations,
          });
          return;
        }

        const canonical = {
          customer_name: (rec.customer_name as string).trim(),
          total_idr: rec.total_idr as number,
        };
        const payloadHash = hashCanonical(canonical);
        const existing = idempotencyStore.get(idemKey);
        if (existing !== undefined) {
          if (existing.payloadHash !== payloadHash) {
            sendProblem(res, {
              type: 'https://nusamarket.test/problems/idempotency-conflict',
              title: 'Konflik Idempotency-Key',
              status: 409,
              detail: 'Kunci idempotensi yang sama tidak boleh dipakai untuk payload nominal atau nama berbeda.',
              instance: '/orders',
            });
            return;
          }
          res.writeHead(existing.statusCode, {
            'Content-Type': 'application/json; charset=utf-8',
            'X-Idempotent-Replayed': 'true',
          });
          res.end(existing.body);
          return;
        }

        const created: OrderDto = {
          order_id: `ORD-${String(orders.length + 1).padStart(4, '0')}`,
          customer_name: canonical.customer_name,
          total_idr: canonical.total_idr,
          created_at_utc: '2026-05-01T08:00:00Z',
          status: 'pending',
        };
        orders.push(created);
        const serialized = JSON.stringify(created);
        idempotencyStore.set(idemKey, { payloadHash, statusCode: 201, body: serialized });

        res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(serialized);
        return;
      }

      sendProblem(res, {
        type: 'about:blank',
        title: 'Endpoint tidak ditemukan',
        status: 404,
        instance: reqUrl.pathname,
      });
    } catch {
      if (!res.headersSent) {
        sendProblem(res, {
          type: 'about:blank',
          title: 'Kesalahan internal server mock',
          status: 500,
        });
      } else {
        res.end();
      }
    }
  });
}
