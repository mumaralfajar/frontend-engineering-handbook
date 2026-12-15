// File: test/legacy-revalidate-bridge.test.ts
import { describe, expect, it } from 'vitest';
import { convertLegacyRevalidateToCacheLife } from '../src/legacy-revalidate-bridge';

describe('Latihan 4 — Jembatan Legacy getStaticProps revalidate', () => {
  it('mengubah revalidate angka maupun false menjadi konfigurasi cacheLife Next.js 16', () => {
    expect(convertLegacyRevalidateToCacheLife(false)).toEqual({ profile: 'max' });
    expect(convertLegacyRevalidateToCacheLife(60)).toEqual({
      stale: 60,
      revalidate: 60,
      expire: 600,
    });
  });
});
