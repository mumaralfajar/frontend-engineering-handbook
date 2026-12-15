// File: test/streaming-bridge.test.ts
import { describe, expect, it } from 'vitest';
import { splitBlockingQueries } from '../src/streaming-bridge.ts';

describe('Latihan 4 — Migrasi getServerSideProps Blocking ke Streaming Shells', () => {
  it('memisahkan query kritis vs sekunder untuk dibungkus Suspense', () => {
    const plan = splitBlockingQueries([
      { name: 'productDetail', critical: true },
      { name: 'relatedArticles', critical: false },
    ]);
    expect(plan).toEqual({
      aboveTheFoldAwait: ['productDetail'],
      streamedSuspense: ['relatedArticles'],
    });
  });
});
