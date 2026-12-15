// File: test/abac-pdp.test.ts
import { describe, expect, it } from 'vitest';
import { canReadInvoice, maskCustomerNik } from '../src/abac-pdp';

describe('Latihan 3 — ABAC & UU PDP Masking', () => {
  it('mencegah akses lintas-user dan menyamarkan NIK', () => {
    expect(canReadInvoice({ id: 'u-1', role: 'CUSTOMER' }, 'u-2')).toBe(false);
    expect(canReadInvoice({ id: 'admin', role: 'MERCHANT_ADMIN' }, 'u-2')).toBe(true);
    expect(maskCustomerNik('3273010101950001')).toBe('************0001');
  });
});
