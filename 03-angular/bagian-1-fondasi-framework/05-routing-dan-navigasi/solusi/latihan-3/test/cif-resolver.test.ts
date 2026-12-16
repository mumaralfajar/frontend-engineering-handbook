// File: test/cif-resolver.test.ts
import { describe, expect, it } from 'vitest';
import { resolveCifSummary } from '../src/cif-resolver';

describe('Latihan 3 — Resolver Parameter CIF', () => {
  it('memvalidasi format CIF dan menentukan tier', () => {
    expect(resolveCifSummary('CIF-1001')).toEqual({
      cif: 'CIF-1001',
      tier: 'PRIORITAS',
    });
    expect(() => resolveCifSummary('BAD')).toThrow(/Format CIF/);
  });
});
