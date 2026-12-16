// File: test/grid-keyboard.test.ts
import { describe, expect, it } from 'vitest';
import { resolveNextGridRowIndex } from '../src/grid-keyboard';

describe('M28 Latihan 4 · Navigasi Keyboard Grid', () => {
  it('menghitung indeks baris berikutnya dalam batas jumlah baris', () => {
    expect(resolveNextGridRowIndex(0, 'ArrowDown', 3)).toBe(1);
    expect(resolveNextGridRowIndex(2, 'ArrowDown', 3)).toBe(2);
    expect(resolveNextGridRowIndex(0, 'ArrowUp', 3)).toBe(0);
    expect(resolveNextGridRowIndex(1, 'End', 3)).toBe(2);
  });
});
