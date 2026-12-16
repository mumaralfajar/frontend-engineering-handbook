// File: test/locale-separator.test.ts
import { describe, expect, it } from 'vitest';
import { resolveLocaleNumberSeparator } from '../src/locale-separator';

describe('M25 Latihan 4 · Pemisah Angka Locale', () => {
  it('memetakan pemisah ribuan dan desimal id-ID vs en-US', () => {
    expect(resolveLocaleNumberSeparator('id-ID')).toEqual({
      group: '.',
      decimal: ',',
    });
    expect(resolveLocaleNumberSeparator('en-US')).toEqual({
      group: ',',
      decimal: '.',
    });
  });
});
