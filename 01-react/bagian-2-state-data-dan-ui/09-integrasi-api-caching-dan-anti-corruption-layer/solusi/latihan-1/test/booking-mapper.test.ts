// File: test/booking-mapper.test.ts
import { describe, expect, it } from 'vitest';
import { mapBookingDto, normalizeProblemDetails } from '../src/booking-mapper.ts';

describe('Latihan 1 · mapBookingDto', () => {
  it('memetakan DTO snake_case ke model domain camelCase dan menolak total desimal', () => {
    expect(
      mapBookingDto({
        booking_id: 'AR-50',
        customer_name: 'Sari',
        total_idr: 150000,
        status_code: 'WAITING',
      }),
    ).toEqual({
      id: 'AR-50',
      customerName: 'Sari',
      totalRupiah: 150000,
      status: 'MENUNGGU',
    });

    expect(() =>
      mapBookingDto({
        booking_id: 'AR-50',
        customer_name: 'Sari',
        total_idr: 150.5,
        status_code: 'WAITING',
      }),
    ).toThrow();
  });

  it('menormalisasi payload error RFC 9457 ProblemDetails dan fallback non-JSON', () => {
    expect(
      normalizeProblemDetails({ title: 'Konflik', status: 409, detail: 'Slot terisi.' }, 409),
    ).toEqual({ title: 'Konflik', status: 409, detail: 'Slot terisi.' });

    expect(normalizeProblemDetails(null, 502)).toEqual({
      title: 'Gangguan layanan',
      status: 502,
      detail: 'Permintaan gagal dengan status HTTP 502.',
    });
  });
});
