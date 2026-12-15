// File: test/booking-mapper.test.ts
import { describe, expect, it } from 'vitest';
import { mapBookingDto } from '../src/booking-mapper.ts';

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
});
