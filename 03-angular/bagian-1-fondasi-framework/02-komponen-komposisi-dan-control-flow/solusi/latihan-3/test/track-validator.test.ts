// File: test/track-validator.test.ts
import { describe, expect, it } from 'vitest';
import { assertUniqueTrackKeys } from '../src/track-validator';

describe('Latihan 3 — Validator Kunci track Unik', () => {
  it('meloloskan kunci unik dan menolak duplikat', () => {
    expect(() =>
      assertUniqueTrackKeys([{ cif: 'C1' }, { cif: 'C2' }], (x) => x.cif)
    ).not.toThrow();
    expect(() =>
      assertUniqueTrackKeys([{ cif: 'C1' }, { cif: 'C1' }], (x) => x.cif)
    ).toThrow(/Duplikasi/);
  });
});
