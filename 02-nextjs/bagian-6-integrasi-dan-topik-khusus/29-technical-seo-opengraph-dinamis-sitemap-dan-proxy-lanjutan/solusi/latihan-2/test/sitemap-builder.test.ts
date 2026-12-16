// File: test/sitemap-builder.test.ts
import { describe, expect, it } from 'vitest';
import { buildSitemapEntries } from '../src/sitemap-builder';

describe('Latihan 2 — Pembangun Entri sitemap.ts', () => {
  it('menyusun entri URL absolut untuk setiap slug produk', () => {
    const entries = buildSitemapEntries('https://nusamarket.test', ['kopi-gayo']);
    expect(entries[0]?.url).toBe('https://nusamarket.test/products/kopi-gayo');
    expect(entries[0]?.priority).toBe(0.8);
  });
});
