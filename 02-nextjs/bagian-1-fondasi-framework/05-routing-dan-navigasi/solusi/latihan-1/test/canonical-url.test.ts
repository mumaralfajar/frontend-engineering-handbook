// File: test/canonical-url.test.ts
import { describe, expect, it } from 'vitest';
import { stripTrackingParams } from '../src/canonical-url.ts';

describe('Latihan 1 — Pembersihan Parameter Pelacak untuk Canonical URL', () => {
  it('menghapus utm_* dan fbclid sambil menjaga parameter kategori', () => {
    expect(
      stripTrackingParams('https://nusamarket.test/products?category=kopi&utm_source=ig&fbclid=123'),
    ).toBe('https://nusamarket.test/products?category=kopi');
  });
});
