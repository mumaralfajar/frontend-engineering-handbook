// File: test/route-group-map.test.ts
import { describe, expect, it } from 'vitest';
import { resolveUrlFromAppPath } from '../src/route-group-map.ts';

describe('Latihan 3 — Pemetaan Route Groups App Router', () => {
  it('menghapus segmen (editorial) dari URL publik akhir', () => {
    expect(resolveUrlFromAppPath('/(editorial)/articles/[slug]/page.tsx')).toBe('/articles/[slug]');
  });
});
