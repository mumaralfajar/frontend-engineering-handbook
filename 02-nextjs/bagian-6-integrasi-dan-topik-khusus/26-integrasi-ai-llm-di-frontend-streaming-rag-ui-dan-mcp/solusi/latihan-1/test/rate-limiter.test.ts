// File: test/rate-limiter.test.ts
import { describe, expect, it } from 'vitest';
import { checkRateLimit } from '../src/rate-limiter';

describe('Latihan 1 — Sliding-Window Rate Limiter', () => {
  it('mengizinkan hingga limit dan mereset setelah window lewat', () => {
    const bucket = new Map<string, number[]>();
    expect(checkRateLimit(bucket, 'u1', 2, 1000, 100)).toBe(true);
    expect(checkRateLimit(bucket, 'u1', 2, 1000, 200)).toBe(true);
    expect(checkRateLimit(bucket, 'u1', 2, 1000, 300)).toBe(false);
    expect(checkRateLimit(bucket, 'u1', 2, 1000, 1250)).toBe(true);
  });
});
