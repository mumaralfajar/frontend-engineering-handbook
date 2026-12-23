// File: src/mocks/auth-handlers.ts
import { http, HttpResponse } from 'msw';
import { API_BASE_URL, AUTH_BASE_URL } from '../auth/session-client.ts';

let refreshCallCount = 0;
let activeToken: string | null = null;

export function getRefreshCallCount(): number {
  return refreshCallCount;
}

export function resetAuthMockState(): void {
  refreshCallCount = 0;
  activeToken = null;
}

export const ALLOWED_CORS_ORIGINS = new Set([
  'https://app.antrerapi.test',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
]);

export function resolveCorsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    Vary: 'Origin',
  };
  if (origin && ALLOWED_CORS_ORIGINS.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Credentials'] = 'true';
  }
  return headers;
}

function buildCorsHeaders(request: Request): Record<string, string> {
  // Pada browser nyata, header Origin selalu dikirim oleh user-agent pada request lintas-origin.
  // happy-dom kadang menahan header Origin dari interceptor MSW namun tetap memvalidasi ACAO.
  const requestOrigin =
    request.headers.get('Origin') ??
    (typeof globalThis.location?.origin === 'string' ? globalThis.location.origin : null);
  return resolveCorsHeaders(requestOrigin);
}

export const authHandlers = [
  http.options('https://auth.antrerapi.test/*', ({ request }) =>
    new HttpResponse(null, {
      status: 204,
      headers: buildCorsHeaders(request),
    }),
  ),

  http.options('https://api.antrerapi.test/*', ({ request }) =>
    new HttpResponse(null, {
      status: 204,
      headers: buildCorsHeaders(request),
    }),
  ),

  http.post(`${AUTH_BASE_URL}/token/refresh`, ({ request }) => {
    refreshCallCount += 1;
    activeToken = `fresh-token-v${refreshCallCount}`;
    return HttpResponse.json(
      {
        access_token: activeToken,
        expires_in: 300,
      },
      { headers: buildCorsHeaders(request) },
    );
  }),

  http.post(`${AUTH_BASE_URL}/logout`, ({ request }) => {
    activeToken = null;
    return HttpResponse.json({ ok: true }, { headers: buildCorsHeaders(request) });
  }),

  http.get(`${API_BASE_URL}/bookings/:id`, ({ params, request }) => {
    const cors = buildCorsHeaders(request);
    const authHeader = request.headers.get('Authorization');
    if (!activeToken || authHeader !== `Bearer ${activeToken}`) {
      return HttpResponse.json(
        {
          type: 'https://antrerapi.test/errors/unauthorized',
          title: 'Access token kedaluwarsa',
          status: 401,
          detail: 'Token sesi kedaluwarsa atau belum valid.',
        },
        {
          status: 401,
          headers: { ...cors, 'Content-Type': 'application/problem+json' },
        },
      );
    }

    const id = String(params['id'] ?? 'AR-101');
    return HttpResponse.json(
      {
        id,
        tenantSlug: 'salon-melati.antrerapi.test',
        customerName: `Pelanggan ${id}`,
      },
      { headers: cors },
    );
  }),
];
