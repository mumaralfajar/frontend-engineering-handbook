// File: test/rollout-hash.test.ts
import { describe, expect, it } from 'vitest';
import { computeTenantBucket, isRolloutEnabled } from '../src/rollout-hash.ts';

describe('Latihan 1 — Rollout Bertahap Deterministik', () => {
  it('selalu menghasilkan bucket 0..99 yang konsisten untuk tenant dan flag yang sama', () => {
    const first = computeTenantBucket('klinik-sehat', 'new_queue_board');
    const second = computeTenantBucket('klinik-sehat', 'new_queue_board');
    expect(first).toBe(second);
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThan(100);
  });

  it('mematuhi batas 0% dan 100%', () => {
    expect(isRolloutEnabled('klinik-sehat', 'new_queue_board', 0)).toBe(false);
    expect(isRolloutEnabled('klinik-sehat', 'new_queue_board', 100)).toBe(true);
  });
});
