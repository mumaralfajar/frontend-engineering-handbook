// File: test/cache-hit-ratio.test.ts
import { describe, expect, it } from 'vitest';
import { computeCdnCacheHitRatio } from '../src/cache-hit-ratio';

describe('Latihan 3 — Kalkulator CDN Cache Hit Ratio', () => {
  it('menghitung persentase akurat dan aman saat total nol', () => {
    expect(computeCdnCacheHitRatio(900, 100)).toBe(90);
    expect(computeCdnCacheHitRatio(0, 0)).toBe(0);
  });
});
