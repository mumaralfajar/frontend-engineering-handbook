// File: test/csrf-origin.test.ts
import { describe, expect, it } from 'vitest';
import { verifyMutationOrigin } from '../src/csrf-origin';

describe('Latihan 2 — CSRF Origin Guard', () => {
  it('menerima same-origin dan menolak cross-site', () => {
    expect(verifyMutationOrigin('https://nusamarket.test', 'same-origin', 'nusamarket.test')).toBe(true);
    expect(verifyMutationOrigin('https://evil.test', 'cross-site', 'nusamarket.test')).toBe(false);
  });
});
