// File: test/rupiah-parser.test.ts
import { describe, expect, it } from 'vitest';
import { formatRupiahDisplay, parseRupiahInteger } from '../src/rupiah-parser';

describe('Latihan 1 — Parser Nominal Rupiah Integer', () => {
  it('mem-parse input berformat titik menjadi integer murni', () => {
    expect(parseRupiahInteger('Rp 2.500.000')).toBe(2500000);
    expect(formatRupiahDisplay(2500000)).toBe('2.500.000');
  });
});
