// File: test/secret-scanner.test.ts
import { describe, expect, it } from 'vitest';
import { hasSecretLeak } from '../src/secret-scanner';

describe('Latihan 1 — Pemindai Secret Bundel Klien', () => {
  it('mengembalikan false untuk bundel aman dan true jika ada token live', () => {
    expect(hasSecretLeak('export const app = "NusaMarket";')).toBe(false);
    expect(hasSecretLeak('const secret = "sk_live_9876543210abc";')).toBe(true);
  });
});
