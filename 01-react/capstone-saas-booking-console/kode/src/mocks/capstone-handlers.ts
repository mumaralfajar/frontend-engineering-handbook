// File: src/mocks/capstone-handlers.ts
import { http, HttpResponse } from 'msw';
import { type BookingItem, INITIAL_BOOKINGS } from '../domain/antrerapi-data.ts';

let mockBookings: BookingItem[] = INITIAL_BOOKINGS.map((item) => ({ ...item }));

export function resetCapstoneMockDb(): void {
  mockBookings = INITIAL_BOOKINGS.map((item) => ({ ...item }));
}

export const capstoneHandlers = [
  http.options('https://api.antrerapi.test/*', () =>
    new HttpResponse(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-Tenant-Slug, Idempotency-Key',
      },
    }),
  ),

  http.get('https://api.antrerapi.test/v1/bookings', ({ request }) => {
    const tenantSlug = request.headers.get('X-Tenant-Slug') ?? 'salon-melati.antrerapi.test';
    const items = mockBookings.filter((item) => item.tenantSlug === tenantSlug);
    return HttpResponse.json({ items });
  }),

  http.post('https://api.antrerapi.test/v1/bookings/:bookingId/checkin', ({ params, request }) => {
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
