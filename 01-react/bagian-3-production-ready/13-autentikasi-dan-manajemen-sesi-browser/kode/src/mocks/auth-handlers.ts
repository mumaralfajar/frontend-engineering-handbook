// File: src/mocks/auth-handlers.ts
import { http, HttpResponse } from 'msw';
import { API_BASE_URL, AUTH_BASE_URL } from '../auth/session-client.ts';

let refreshCallCount = 0;

export function getRefreshCallCount(): number {
  return refreshCallCount;
}

export function resetAuthMockState(): void {
  refreshCallCount = 0;
}

export const authHandlers = [
  http.options('https://auth.antrerapi.test/*', () =>
    new HttpResponse(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    }),
  ),

  http.options('https://api.antrerapi.test/*', () =>
    new HttpResponse(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    }),
  ),

  http.post(`${AUTH_BASE_URL}/token/refresh`, () => {
    refreshCallCount += 1;
    return HttpResponse.json({
      access_token: `fresh-token-v${refreshCallCount}`,
      expires_in: 300,
    });
  }),

  http.post(`${AUTH_BASE_URL}/logout`, () => HttpResponse.json({ ok: true })),

  http.get(`${API_BASE_URL}/bookings/:id`, ({ params, request }) => {
    const authHeader = request.headers.get('Authorization');
    if (authHeader !== 'Bearer fresh-token-v1') {
      return HttpResponse.json(
        {
          type: 'https://antrerapi.test/errors/unauthorized',
          title: 'Access token kedaluwarsa',
          status: 401,
          detail: 'Token sesi kedaluwarsa atau belum valid.',
        },
        { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
      );
    }

    const id = String(params['id'] ?? 'AR-101');
    return HttpResponse.json({
      id,
      tenantSlug: 'salon-melati.antrerapi.test',
      customerName: `Pelanggan ${id}`,
    });
  }),
];
