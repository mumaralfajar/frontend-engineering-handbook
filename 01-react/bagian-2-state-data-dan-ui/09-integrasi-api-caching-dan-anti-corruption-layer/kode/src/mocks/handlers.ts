// File: src/mocks/handlers.ts
import { http, HttpResponse } from 'msw';
import type { BookingDto } from '../contracts/openapi-booking-dto.ts';

const INITIAL_MOCK_DB: readonly BookingDto[] = [
  {
    booking_id: 'AR-101',
    tenant_slug: 'salon-melati.antrerapi.test',
    customer_name: 'Ayu Lestari',
    customer_phone: '081234568901',
    service_title: 'Potong & Cuci Premium',
    staff_name: 'Rani',
    total_idr: 120000,
    start_iso_utc: '2026-12-16T03:00:00.000Z',
    status_code: 'WAITING',
  },
  {
    booking_id: 'AR-102',
    tenant_slug: 'salon-melati.antrerapi.test',
    customer_name: 'Budi Santoso',
    customer_phone: '081398765432',
    service_title: 'Creambath Aromaterapi',
    staff_name: 'Dimas',
    total_idr: 185000,
    start_iso_utc: '2026-12-16T04:30:00.000Z',
    status_code: 'WAITING',
  },
  {
    booking_id: 'AR-201',
    tenant_slug: 'klinik-sehat.antrerapi.test',
    customer_name: 'Citra Wijaya',
    customer_phone: '081122334455',
    service_title: 'Konsultasi Perawatan Kulit',
    staff_name: 'dr. Nadia',
    total_idr: 250000,
    start_iso_utc: '2026-12-16T02:00:00.000Z',
    status_code: 'WAITING',
  },
];

let mockDb: BookingDto[] = INITIAL_MOCK_DB.map((row) => ({ ...row }));

export function resetMockDb(): void {
  mockDb = INITIAL_MOCK_DB.map((row) => ({ ...row }));
}

export const handlers = [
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
    const url = new URL(request.url);
    const page = Number(url.searchParams.get('page') ?? '1');
    const tenantSlug = request.headers.get('X-Tenant-Slug') ?? 'salon-melati.antrerapi.test';

    const tenantRows = mockDb.filter((row) => row.tenant_slug === tenantSlug);
    const pageSize = 1;
    const totalPages = Math.max(1, Math.ceil(tenantRows.length / pageSize));
    const start = (page - 1) * pageSize;

    return HttpResponse.json({
      items: tenantRows.slice(start, start + pageSize),
      page,
      total_pages: totalPages,
    });
  }),

  http.post('https://api.antrerapi.test/v1/bookings/:bookingId/checkin', ({ params }) => {
    const id = String(params['bookingId'] ?? '');
    if (id === 'AR-102') {
      return HttpResponse.json(
        {
          type: 'https://antrerapi.test/errors/slot-conflict',
          title: 'Slot sudah terisi',
          status: 409,
          detail: 'Check-in AR-102 ditolak karena kursi Dimas baru saja dipakai.',
        },
        {
          status: 409,
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );
    }

    const target = mockDb.find((row) => row.booking_id === id);
    if (target) {
      target.status_code = 'CHECKED_IN';
    }
    return HttpResponse.json({ booking_id: id, status_code: 'CHECKED_IN' });
  }),
];
