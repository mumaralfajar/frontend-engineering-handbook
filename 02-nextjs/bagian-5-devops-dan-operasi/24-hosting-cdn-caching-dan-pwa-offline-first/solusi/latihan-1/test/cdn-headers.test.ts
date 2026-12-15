// File: test/cdn-headers.test.ts
import { describe, expect, it } from 'vitest';
import { resolveCdnCacheControl } from '../src/cdn-headers';

describe('Latihan 1 — Kebijakan Header Cache-Control CDN', () => {
  it('mengembalikan header cache sesuai tingkat sensitivitas rute', () => {
    expect(resolveCdnCacheControl('/_next/static/app.js')).toContain('immutable');
    expect(resolveCdnCacheControl('/api/v1/public-catalog')).toContain('s-maxage=60');
    expect(resolveCdnCacheControl('/api/auth/me')).toBe('private, no-store');
    expect(resolveCdnCacheControl('/checkout')).toBe('private, no-store');
  });
});
