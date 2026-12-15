// File: test/tenant-query-keys.test.ts
import { describe, expect, it } from 'vitest';
import { tenantBookingKeys } from '../src/tenant-query-keys.ts';

describe('Latihan 2 · tenantBookingKeys', () => {
  it('menghasilkan prefix key terisolasi per tenantSlug', () => {
    expect(tenantBookingKeys.tenant('salon-melati.antrerapi.test')).toEqual([
      'tenant',
      'salon-melati.antrerapi.test',
    ]);
    expect(tenantBookingKeys.list('salon-melati.antrerapi.test', 2)).toEqual([
      'tenant',
      'salon-melati.antrerapi.test',
      'bookings',
      { page: 2 },
    ]);
    expect(tenantBookingKeys.detail('klinik-sehat.antrerapi.test', 'AR-201')).toEqual([
      'tenant',
      'klinik-sehat.antrerapi.test',
      'bookings',
      'AR-201',
    ]);
  });
});
