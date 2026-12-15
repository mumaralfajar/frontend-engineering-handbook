// File: test/hreflang-builder.test.ts
import { describe, expect, it } from 'vitest';
import { buildHreflangAlternates } from '../src/hreflang-builder';

describe('Latihan 4 — Generator Metadata hreflang', () => {
  it('menyusun canonical dan alternates id-ID, en-US, x-default', () => {
    const res = buildHreflangAlternates('https://nusamarket.test', '/articles');
    expect(res.canonical).toBe('https://nusamarket.test/id/articles');
    expect(res.languages['en-US']).toBe('https://nusamarket.test/en/articles');
    expect(res.languages['x-default']).toBe('https://nusamarket.test/id/articles');
  });
});
