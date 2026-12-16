// File: test/fee-strategy.test.ts
import { describe, expect, it } from 'vitest';
import { resolveTransferFeeIdr } from '../src/fee-strategy.js';

describe('Latihan 1 · Fee Strategy Registry', () => {
  it('mengembalikan biaya integer sesuai kanal pembayaran Indonesia', () => {
    expect(resolveTransferFeeIdr('BI-FAST')).toBe(2500);
    expect(resolveTransferFeeIdr('RTGS')).toBe(30000);
    expect(resolveTransferFeeIdr('SKN')).toBe(2900);
  });
});
