// File: test/legacy-adapter.test.ts
import { describe, expect, it } from 'vitest';
import { mapLegacyBookingDto } from '../src/legacy-adapter.ts';

describe('Latihan 1 · mapLegacyBookingDto', () => {
  it('mengubah snake_case DTO menjadi domain model serta me-mask telepon', () => {
    expect(
      mapLegacyBookingDto({
        booking_id: 'AR-201',
        customer_phone: '081234568901',
        total_idr: 175000,
      }),
    ).toEqual({
      id: 'AR-201',
      maskedPhone: '0812-****-8901',
      totalRupiah: 175000,
    });
  });
});
