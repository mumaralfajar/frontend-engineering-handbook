// File: test/voucher-calc.test.ts
import { describe, expect, it } from 'vitest';
import { computeFinalIdr } from '../src/voucher-calc';

describe('Latihan 1 — Unit Test Kalkulasi Voucher', () => {
  it('menghitung total akhir integer IDR dan menolak float', () => {
    expect(computeFinalIdr({ subtotalIdr: 85000, discountIdr: 15000 })).toBe(70000);
    expect(() => computeFinalIdr({ subtotalIdr: 85000.5, discountIdr: 0 })).toThrow();
  });
});
