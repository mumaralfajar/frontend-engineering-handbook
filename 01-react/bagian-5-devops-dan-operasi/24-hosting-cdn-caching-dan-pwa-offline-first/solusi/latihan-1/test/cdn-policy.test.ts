// File: test/cdn-policy.test.ts
import { describe, expect, it } from 'vitest';
import { resolveCdnCacheHeader } from '../src/cdn-policy.ts';

describe('Latihan 1 — Aturan Cache-Control CDN', () => {
  it('membedakan index.html, env.js, sw.js, dan aset hashed', () => {
    expect(resolveCdnCacheHeader('/index.html')).toBe('no-cache, must-revalidate');
    expect(resolveCdnCacheHeader('/env.js')).toContain('no-store');
    expect(resolveCdnCacheHeader('/sw.js')).toContain('max-age=0');
    expect(resolveCdnCacheHeader('/assets/main-89ab.js')).toContain('immutable');
  });
});
