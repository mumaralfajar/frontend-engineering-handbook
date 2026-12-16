// File: test/rollout-bucket.test.ts
import { describe, expect, it } from 'vitest';
import { isInRolloutBucket } from '../src/rollout-bucket.js';

describe('Latihan 4 · Deterministic Rollout Bucket', () => {
  it('menghasilkan keputusan konsisten untuk key sama dan patuh batas 0%/100%', () => {
    expect(isInRolloutBucket('JKT-01', 0)).toBe(false);
    expect(isInRolloutBucket('JKT-01', 100)).toBe(true);
    expect(isInRolloutBucket('JKT-01', 25)).toBe(
      isInRolloutBucket('JKT-01', 25)
    );
  });
});
