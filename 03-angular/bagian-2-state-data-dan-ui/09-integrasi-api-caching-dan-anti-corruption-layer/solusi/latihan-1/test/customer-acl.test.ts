// File: test/customer-acl.test.ts
import { describe, expect, it } from 'vitest';
import { mapCustomerDto } from '../src/customer-acl.js';

describe('Latihan 1 · ACL Mapper', () => {
  it('me-mask NIK (BR-04) dan memvalidasi saldo integer (BR-02)', () => {
    expect(
      mapCustomerDto({
        cif_no: 'CIF-10',
        nik_raw: '3171000000000009',
        balance_idr: 500000,
      })
    ).toEqual({
      cif: 'CIF-10',
      maskedNik: '3171********0009',
      balanceIdr: 500000,
    });
    expect(() =>
      mapCustomerDto({
        cif_no: 'CIF-11',
        nik_raw: '3171000000000009',
        balance_idr: 10.5,
      })
    ).toThrow(/BR-02/);
  });
});
