// File: test/retry-policy.test.ts
import { describe, expect, it } from 'vitest';
import { shouldRetryHttpStatus } from '../src/retry-policy.js';

describe('Latihan 3 · Retry Policy', () => {
  it('hanya mengulang GET/PUT pada status 429/503 di bawah maxAttempts', () => {
    expect(shouldRetryHttpStatus('GET', 503, 0)).toBe(true);
    expect(shouldRetryHttpStatus('GET', 429, 1)).toBe(true);
    expect(shouldRetryHttpStatus('GET', 429, 2)).toBe(false);
    expect(shouldRetryHttpStatus('GET', 404, 0)).toBe(false);
    expect(shouldRetryHttpStatus('POST', 503, 0)).toBe(false);
  });
});
