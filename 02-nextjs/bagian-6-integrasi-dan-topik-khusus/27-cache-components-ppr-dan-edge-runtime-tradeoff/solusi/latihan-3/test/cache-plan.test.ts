// File: test/cache-plan.test.ts
import { describe, expect, it } from 'vitest';
import { buildCacheTagPlan } from '../src/cache-plan';

describe('Latihan 3 — Perencana Cache Tag & Life', () => {
  it('memetakan domain ke profil cacheLife dan cacheTag', () => {
    expect(buildCacheTagPlan('catalog')).toEqual({
      life: 'minutes',
      tags: ['nusamarket-catalog'],
    });
    expect(buildCacheTagPlan('promo').life).toBe('seconds');
  });
});
