// File: test/pure-derived.test.ts
import { describe, expect, it } from 'vitest';
import { selectActiveSlotIds } from '../src/pure-derived.ts';

describe('Latihan 2 — Nilai Turunan Murni Tanpa Boilerplate', () => {
  it('memfilter slot aktif tanpa memutasi array sumber', () => {
    const source = [
      { id: 'S1', active: true },
      { id: 'S2', active: false },
    ] as const;
    expect(selectActiveSlotIds(source)).toEqual(['S1']);
    expect(source.length).toBe(2);
  });
});
