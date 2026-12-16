// File: test/rupiah-safe.test.ts
import { describe, expect, it } from 'vitest';
import { formatRupiahSafe, parseRupiahInteger } from '../src/rupiah-safe';

describe('M25 Latihan 1 · Rupiah Integer BR-02', () => {
  it('memformat integer rupiah dan menolak pecahan atau negatif', () => {
    expect(formatRupiahSafe(500000)).toMatch(/Rp\s*500\.000/);
    expect(() => formatRupiahSafe(10.5)).toThrow(/BR-02/);
    expect(parseRupiahInteger('Rp 1.250.000')).toBe(1250000);
    expect(() => parseRupiahInteger('-1000')).toThrow(/BR-02/);
  });
});
