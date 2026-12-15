// File: packages/contracts/test/contracts.test.ts
import { describe, expect, it } from 'vitest';
import { BookingContractSchema, formatRupiah } from '../src/index.ts';

describe('@antrerapi/contracts', () => {
  it('memvalidasi kontrak booking dan memformat integer IDR', () => {
    const parsed = BookingContractSchema.parse({
      id: 'AR-101',
      tenantSlug: 'salon-melati.antrerapi.test',
      customerName: 'Ayu Lestari',
      totalRupiah: 155000,
      status: 'MENUNGGU',
    });
    expect(parsed.status).toBe('MENUNGGU');
    expect(formatRupiah(155000)).toContain('155.000');
  });
});
