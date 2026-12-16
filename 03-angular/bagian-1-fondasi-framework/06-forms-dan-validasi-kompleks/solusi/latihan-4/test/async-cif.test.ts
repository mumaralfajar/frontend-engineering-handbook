// File: test/async-cif.test.ts
import { describe, expect, it } from 'vitest';
import { checkCifExistsAsync } from '../src/async-cif';

describe('Latihan 4 — Async Validator Keberadaan CIF', () => {
  it('mengembalikan null jika ditemukan dan cifNotFound jika tidak ada', async () => {
    const lookup = async (cif: string) => cif === 'CIF-1001';
    expect(await checkCifExistsAsync('CIF-1001', lookup)).toBeNull();
    expect(await checkCifExistsAsync('CIF-9999', lookup)).toEqual({
      cifNotFound: true,
    });
  });
});
