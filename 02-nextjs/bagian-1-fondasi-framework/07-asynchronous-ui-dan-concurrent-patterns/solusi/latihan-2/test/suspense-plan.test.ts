// File: test/suspense-plan.test.ts
import { describe, expect, it } from 'vitest';
import { identifySlowSuspenseSections } from '../src/suspense-plan.ts';

describe('Latihan 2 — Penempatan Boundary Nested Suspense', () => {
  it('memisahkan bagian lambat agar dibungkus Suspense independen', () => {
    const slow = identifySlowSuspenseSections([
      { id: 'hero', expectedMs: 20 },
      { id: 'recommendations', expectedMs: 320 },
      { id: 'reviews', expectedMs: 450 },
    ]);
    expect(slow).toEqual(['recommendations', 'reviews']);
  });
});
