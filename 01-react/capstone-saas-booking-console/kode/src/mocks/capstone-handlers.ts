// File: src/mocks/capstone-handlers.ts
import { http, HttpResponse } from 'msw';
import { CAPSTONE_AUTH_BASE } from '../auth/capstone-auth.ts';
import { type BookingItem, INITIAL_BOOKINGS } from '../domain/antrerapi-data.ts';

let mockBookings: BookingItem[] = INITIAL_BOOKINGS.map((item) => ({ ...item }));
let authRefreshCount = 0;
let activeAuthToken: string | null = null;
let lastTraceparent: string | null = null;

export function resetCapstoneMockDb(): void {
  mockBookings = INITIAL_BOOKINGS.map((item) => ({ ...item }));
  authRefreshCount = 0;
  activeAuthToken = null;
  lastTraceparent = null;
}

export function getCapstoneAuthRefreshCount(): number {
  return authRefreshCount;
}

export function getLastCapstoneTraceparent(): string | null {
  return lastTraceparent;
}

const ALLOWED_CAPSTONE_CORS_ORIGINS = new Set([
  'https://app.antrerapi.test',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

export function resolveCapstoneCorsHeaders(
  origin: string | null,
  allowHeaders: string,
): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': allowHeaders,
    Vary: 'Origin',
  };
  if (origin && ALLOWED_CAPSTONE_CORS_ORIGINS.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Credentials'] = 'true';
  }
  return headers;
}

function buildCapstoneCorsHeaders(request: Request, allowHeaders: string): Record<string, string> {
  const origin =
    request.headers.get('Origin') ??
    (typeof globalThis.location?.origin === 'string' ? globalThis.location.origin : null);
  return resolveCapstoneCorsHeaders(origin, allowHeaders);
}

export const capstoneHandlers = [
  http.options('https://api.antrerapi.test/*', ({ request }) =>
    new HttpResponse(null, {
      status: 204,
      headers: buildCapstoneCorsHeaders(
        request,
        'Content-Type, X-Tenant-Slug, Idempotency-Key, traceparent, Authorization',
      ),
    }),
  ),

  http.options('https://auth.antrerapi.test/*', ({ request }) =>
    new HttpResponse(null, {
      status: 204,
      headers: buildCapstoneCorsHeaders(request, 'Content-Type, Authorization'),
    }),
  ),

  http.post(`${CAPSTONE_AUTH_BASE}/auth/refresh`, () => {
    authRefreshCount += 1;
    activeAuthToken = `capstone-token-v${authRefreshCount}`;
    return HttpResponse.json({
      access_token: activeAuthToken,
      expires_in: 300,
    });
  }),

  http.post(`${CAPSTONE_AUTH_BASE}/auth/logout`, () => {
    activeAuthToken = null;
    return HttpResponse.json({ ok: true });
  }),

  http.get('https://api.antrerapi.test/v1/protected-summary', ({ request }) => {
    lastTraceparent = request.headers.get('traceparent');
    const authHeader = request.headers.get('Authorization');
    if (!activeAuthToken || authHeader !== `Bearer ${activeAuthToken}`) {
      return HttpResponse.json(
        {
          type: 'https://antrerapi.test/errors/unauthorized',
          title: 'Token sesi tidak valid',
          status: 401,
          detail: 'Token akses perlu diperbarui.',
        },
        { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
      );
    }
    return HttpResponse.json({ ok: true, tenant: request.headers.get('X-Tenant-Slug') });
  }),

  http.get('https://api.antrerapi.test/v1/bookings', ({ request }) => {
    lastTraceparent = request.headers.get('traceparent');
    const tenantSlug = request.headers.get('X-Tenant-Slug') ?? 'salon-melati.antrerapi.test';
    const items = mockBookings.filter((item) => item.tenantSlug === tenantSlug);
    return HttpResponse.json({ items });
  }),

  http.post('https://api.antrerapi.test/v1/bookings/:bookingId/checkin', ({ params, request }) => {
    lastTraceparent = request.headers.get('traceparent');
    const bookingId = String(params['bookingId'] ?? '');
    const idempotencyKey = request.headers.get('Idempotency-Key');
    if (!idempotencyKey) {
      return HttpResponse.json(
        {
          type: 'https://antrerapi.test/errors/missing-idempotency-key',
          title: 'Idempotency-Key wajib disertakan',
          status: 400,
          detail: 'Header Idempotency-Key diperlukan untuk mutasi check-in.',
        },
        { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
      );
    }

    if (bookingId === 'AR-422') {
      return HttpResponse.json(
        {
          type: 'https://antrerapi.test/errors/validation-failed',
          title: 'Data booking tidak valid',
          status: 422,
          detail: 'Slot AR-422 melewati jam operasional outlet.',
        },
        { status: 422, headers: { 'Content-Type': 'application/problem+json' } },
      );
    }

    if (bookingId === 'AR-102') {
      return HttpResponse.json(
        {
          type: 'https://antrerapi.test/errors/slot-conflict',
          title: 'Slot sudah terisi',
          status: 409,
          detail: 'Check-in AR-102 ditolak server (409 Conflict).',
          alternativeSlots: ['10:30', '11:30'],
        },
        { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
      );
    }

    const found = mockBookings.find((item) => item.id === bookingId);
    if (found) {
      found.status = 'CHECKIN';
    }
    return HttpResponse.json({ ok: true, bookingId });
  }),
];
