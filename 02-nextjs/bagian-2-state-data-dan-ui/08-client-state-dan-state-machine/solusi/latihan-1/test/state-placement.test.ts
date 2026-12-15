// File: test/state-placement.test.ts
import { describe, expect, it } from 'vitest';
import { classifyStateOwner, sanitizeCatalogParams } from '../src/state-placement';

describe('Latihan 1 — Taksonomi State & Sanitasi searchParams', () => {
  it('mengklasifikasikan pemilik state dan menormalisasi parameter URL', () => {
    expect(classifyStateOwner('filter')).toBe('url');
    expect(classifyStateOwner('catalog_price')).toBe('server');
    expect(classifyStateOwner('checkout_step')).toBe('client-store');
    expect(classifyStateOwner('tooltip_open')).toBe('local');

    expect(sanitizeCatalogParams({ category: '  Kopi ', page: '-3' })).toEqual({
      category: 'kopi',
      page: 1,
    });
  });
});
