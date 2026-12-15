// File: test/booking-contract.test.ts
import { describe, expect, it } from 'vitest';
import { parseBookingContract } from '../src/booking-contract.ts';

describe('Latihan 2 · parseBookingContract', () => {
  it('menerima tenant *.antrerapi.test dan menolak angka desimal', () => {
    expect(
      parseBookingContract({
        id: 'AR-101',
        tenantSlug: 'salon-melati.antrerapi.test',
        totalRupiah: 150000,
      }).totalRupiah,
    ).toBe(150000);

    expect(() =>
      parseBookingContract({
        id: 'AR-101',
        tenantSlug: 'salon-melati.antrerapi.test',
        totalRupiah: 150.5,
      }),
    ).toThrow();
  });
});
