// File: test/idr-formatter.test.ts
import { describe, expect, it } from 'vitest';
import { sumAndFormatIdr } from '../src/idr-formatter.ts';

describe('Latihan 1 — Formatter IDR Bebas Floating-Point', () => {
  it('menjumlahkan nominal integer dan memformat dengan pemisah ribuan Indonesia', () => {
    const out = sumAndFormatIdr([75000, 125000]);
    expect(out).toContain('Rp');
    expect(out).toContain('200.000');
  });

  it('menolak angka pecahan atau negatif', () => {
    expect(() => sumAndFormatIdr([1000.25])).toThrow(/integer/i);
    expect(() => sumAndFormatIdr([-500])).toThrow(/integer/i);
  });
});
