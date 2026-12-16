// File: test/token-expiry.test.ts
import { describe, expect, it } from 'vitest';
import { isTokenExpiringSoon } from '../src/token-expiry.js';

describe('Latihan 4 · Token Expiry Skew', () => {
  it('menandai token hampir kedaluwarsa saat sisa waktu <= 30 detik', () => {
    expect(isTokenExpiringSoon(100_000, 75_000, 30_000)).toBe(true);
    expect(isTokenExpiringSoon(200_000, 75_000, 30_000)).toBe(false);
  });
});
