// File: test/ab-bucket.test.ts
import { describe, expect, it } from 'vitest';
import { assignAbBucketHeader } from '../src/ab-bucket';

describe('Latihan 4 — Penentu A/B Bucket Header', () => {
  it('selalu mengembalikan A atau B secara deterministik', () => {
    const first = assignAbBucketHeader('visitor-99');
    const second = assignAbBucketHeader('visitor-99');
    expect(['A', 'B']).toContain(first);
    expect(first).toBe(second);
  });
});
