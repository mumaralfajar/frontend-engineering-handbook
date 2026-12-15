// File: test/coalescer.test.ts
import { describe, expect, it } from 'vitest';
import { coalesceLatestById } from '../src/coalescer';

describe('Latihan 2 — Coalescing Backpressure', () => {
  it('menjaga nilai terbaru per id dan membatasi kapasitas antrean', () => {
    const out = coalesceLatestById(
      [
        { id: 'A', stock: 9 },
        { id: 'A', stock: 4 },
        { id: 'B', stock: 3 },
        { id: 'C', stock: 1 },
      ],
      2,
    );
    expect(out).toEqual([
      { id: 'B', stock: 3 },
      { id: 'C', stock: 1 },
    ]);
  });
});
