// File: test/cif-cache.test.ts
import { describe, expect, it } from 'vitest';
import { createCifCache, fincoreKeys } from '../src/cif-cache.js';

describe('Latihan 4 · Query Key Factory & Cache', () => {
  it('menghasilkan key deterministik dan mendukung invalidasi per CIF', () => {
    const cache = createCifCache<{ readonly name: string }>();
    expect(fincoreKeys.cifDetail(' cif-01 ')).toBe('fincore:cif:CIF-01');
    cache.set('cif-01', { name: 'Budi' });
    expect(cache.get('CIF-01')).toEqual({ name: 'Budi' });
    expect(cache.invalidate('cif-01')).toBe(true);
    expect(cache.get('CIF-01')).toBeUndefined();
  });
});
