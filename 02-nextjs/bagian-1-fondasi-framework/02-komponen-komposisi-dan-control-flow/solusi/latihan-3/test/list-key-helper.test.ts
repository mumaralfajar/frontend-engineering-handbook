// File: test/list-key-helper.test.ts
import { describe, expect, it } from 'vitest';
import { getStableCatalogKeys } from '../src/list-key-helper.ts';

describe('Latihan 3 — Key Stabil & Unik pada List JSX', () => {
  it('menolak SKU duplikat dan mengembalikan key stabil', () => {
    expect(getStableCatalogKeys([{ sku: 'A1' }, { sku: 'A2' }])).toEqual(['A1', 'A2']);
    expect(() => getStableCatalogKeys([{ sku: 'A1' }, { sku: 'A1' }])).toThrow(/duplikat/i);
  });
});
