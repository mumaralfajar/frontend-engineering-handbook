// File: test/pages-to-app-migration.test.ts
import { describe, expect, it } from 'vitest';
import {
  auditPagesToAppRoute,
  computeCdnCacheHitRatio,
  mapLegacyDataFetcher,
  resolveMultiZoneTarget,
} from '../src/lib/migration-planner';

describe('Modul 30 — Migrasi Pages Router → App Router & Multi-Zones', () => {
  it('mendeteksi konflik rute antara pages/ dan app/', () => {
    expect(auditPagesToAppRoute(['/legacy', '/promo'], ['/products'])).toEqual({
      ok: true,
      conflicts: [],
    });
    expect(auditPagesToAppRoute(['/products'], ['/products'])).toEqual({
      ok: false,
      conflicts: ['/products'],
    });
  });

  it('memetakan data fetcher lama ke padanan App Router', () => {
    expect(mapLegacyDataFetcher('getServerSideProps')).toContain('Server Component');
    expect(mapLegacyDataFetcher('getStaticProps')).toContain('use cache');
    expect(mapLegacyDataFetcher('getStaticPaths')).toBe('generateStaticParams()');
  });

  it('menghitung CDN cache hit ratio dan merutekan Multi-Zones', () => {
    expect(computeCdnCacheHitRatio(950, 50)).toBe(95);
    expect(computeCdnCacheHitRatio(0, 0)).toBe(0);
    expect(resolveMultiZoneTarget('/editorial/kopi')).toBe(
      'https://editorial.nusamarket.test'
    );
  });
});
