// File: test/roving-tabindex.test.ts
import { describe, expect, it } from 'vitest';
import { computeNextRovingIndex } from '../src/roving-tabindex.js';

describe('Latihan 3 · Roving Tabindex', () => {
  it('memutar indeks dengan ArrowDown/ArrowUp serta mendukung Home/End', () => {
    expect(computeNextRovingIndex(2, 3, 'ArrowDown')).toBe(0);
    expect(computeNextRovingIndex(0, 3, 'ArrowUp')).toBe(2);
    expect(computeNextRovingIndex(1, 3, 'Home')).toBe(0);
    expect(computeNextRovingIndex(0, 3, 'End')).toBe(2);
  });
});
