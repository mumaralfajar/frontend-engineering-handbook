// File: test/async-params.test.ts
import { describe, expect, it } from 'vitest';
import { resolveSlugOrNull } from '../src/async-params.ts';

describe('Latihan 2 — Async params Next.js 16', () => {
  it('membuka Promise params dan memvalidasi format slug URL-safe', async () => {
    await expect(resolveSlugOrNull(Promise.resolve({ slug: 'kopi-gayo' }))).resolves.toBe('kopi-gayo');
    await expect(resolveSlugOrNull(Promise.resolve({ slug: '../etc/passwd' }))).resolves.toBeNull();
  });
});
