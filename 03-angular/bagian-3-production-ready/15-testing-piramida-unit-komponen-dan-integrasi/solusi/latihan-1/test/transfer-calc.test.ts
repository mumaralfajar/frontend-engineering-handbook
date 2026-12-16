// File: test/transfer-calc.test.ts
import { describe, expect, it } from 'vitest';
import { calculateTransferTotalIdr } from '../src/transfer-calc.js';

describe('Latihan 1 · Pure Domain Transfer Calc', () => {
  it('menjumlahkan nominal integer dan menolak desimal float (BR-02)', () => {
    expect(calculateTransferTotalIdr(500000, 2500)).toBe(502500);
    expect(() => calculateTransferTotalIdr(100.25, 2500)).toThrow(/BR-02/);
  });
});
