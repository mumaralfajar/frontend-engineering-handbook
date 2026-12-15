// File: test/fee-strategy.test.ts
import { describe, expect, it } from 'vitest';
import { computePaymentFeeIdr } from '../src/fee-strategy';

describe('Latihan 1 — Payment Strategy Fee', () => {
  it('mengembalikan biaya admin integer IDR sesuai channel', () => {
    expect(computePaymentFeeIdr('QRIS')).toBe(0);
    expect(computePaymentFeeIdr('VA')).toBe(2500);
    expect(computePaymentFeeIdr('EWALLET')).toBe(1500);
  });
});
