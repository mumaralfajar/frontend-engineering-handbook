// File: test/sbom-verifier.test.ts
import { describe, expect, it } from 'vitest';
import { validateSbomComponents } from '../src/sbom-verifier.js';

describe('Latihan 2 · CycloneDX SBOM Verifier', () => {
  it('mewajibkan purl pkg:npm/ dan versi tidak kosong', () => {
    expect(
      validateSbomComponents([
        {
          name: '@angular/core',
          version: '22.3.3',
          purl: 'pkg:npm/%40angular/core@22.3.3',
        },
      ])
    ).toBe(true);
    expect(
      validateSbomComponents([{ name: 'x', version: '1.0.0', purl: 'bad' }])
    ).toBe(false);
  });
});
