// File: test/server-pricing.test.ts
import { describe, expect, it } from 'vitest';
import { computeAuthoritativeSubtotal } from '../src/server-pricing.ts';

describe('Latihan 2 — Perhitungan Harga Otoritatif di Server (BR-01/BR-02)', () => {
  it('menghitung subtotal integer IDR berdasarkan katalog server', () => {
    expect(computeAuthoritativeSubtotal('NM-101', 2)).toBe(170000);
    expect(() => computeAuthoritativeSubtotal('NM-101', 1.5)).toThrow(/integer/i);
  });
});
