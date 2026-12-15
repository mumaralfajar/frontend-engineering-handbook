// File: test/legacy-i18n-bridge.test.ts
import { describe, expect, it } from 'vitest';
import { migrateLegacyPriceString } from '../src/legacy-i18n-bridge.ts';

describe('Latihan 4 — Migrasi Penggabungan String Manual IDR', () => {
  it('mengubah angka legacy menjadi format Rupiah resmi id-ID', () => {
    const out = migrateLegacyPriceString(150000);
    expect(out).toContain('Rp');
    expect(out).toContain('150.000');
  });
});
