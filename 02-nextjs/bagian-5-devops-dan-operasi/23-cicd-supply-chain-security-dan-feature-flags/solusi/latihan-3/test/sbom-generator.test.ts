// File: test/sbom-generator.test.ts
import { describe, expect, it } from 'vitest';
import { generateSbomInventory } from '../src/sbom-generator';

describe('Latihan 3 — Generator SBOM & Audit Versi', () => {
  it('menghasilkan daftar komponen terurut dan menolak latest', () => {
    expect(generateSbomInventory({ react: '19.3.1', next: '16.5.1' })).toEqual([
      { name: 'next', version: '16.5.1' },
      { name: 'react', version: '19.3.1' },
    ]);
    expect(() => generateSbomInventory({ foo: 'latest' })).toThrow(/Unpinned/);
  });
});
