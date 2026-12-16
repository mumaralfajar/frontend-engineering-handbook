// File: test/fetcher-mapper.test.ts
import { describe, expect, it } from 'vitest';
import { mapLegacyDataFetcher } from '../src/fetcher-mapper';

describe('Latihan 2 — Pemeta Data Fetcher Lama', () => {
  it('memetakan tiga fetcher Pages Router ke App Router', () => {
    expect(mapLegacyDataFetcher('getServerSideProps')).toContain('Suspense');
    expect(mapLegacyDataFetcher('getStaticProps')).toContain('use cache');
    expect(mapLegacyDataFetcher('getStaticPaths')).toBe('generateStaticParams()');
  });
});
