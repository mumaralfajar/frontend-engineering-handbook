// File: test/virtual-window.test.ts
import { describe, expect, it } from 'vitest';
import { computeVirtualWindow } from '../src/virtual-window.js';

describe('Latihan 1 · Virtual Window Calculator', () => {
  it('menghitung jendela render kecil untuk 10.000 baris dengan overscan', () => {
    const win = computeVirtualWindow(400, 240, 40, 10000, 2);
    expect(win).toEqual({ startIndex: 8, endIndex: 18 });
  });
});
