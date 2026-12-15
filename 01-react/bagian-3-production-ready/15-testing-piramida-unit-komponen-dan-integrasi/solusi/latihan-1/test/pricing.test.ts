// File: test/pricing.test.ts
import { describe, expect, it } from 'vitest';
import { calculateDiscountedTotal } from '../src/pricing.ts';

describe('Latihan 1 · calculateDiscountedTotal', () => {
  it('menghitung diskon integer rupiah dan menolak angka desimal', () => {
    expect(calculateDiscountedTotal(150000, 10)).toBe(135000);
    expect(calculateDiscountedTotal(150000, 0)).toBe(150000);
    expect(calculateDiscountedTotal(150000, 100)).toBe(0);
    expect(() => calculateDiscountedTotal(150.5, 10)).toThrow();
    expect(() => calculateDiscountedTotal(150000, Number.NaN)).toThrow();
  });
});
