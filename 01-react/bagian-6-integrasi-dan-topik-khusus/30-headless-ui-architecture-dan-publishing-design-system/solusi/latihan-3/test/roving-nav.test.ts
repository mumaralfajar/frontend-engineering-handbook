// File: test/roving-nav.test.ts
import { describe, expect, it } from 'vitest';
import { computeNextRovingIndex } from '../src/roving-nav.ts';

describe('Latihan 3 — Navigasi Keyboard Roving Tabindex', () => {
  it('berputar mulus di ujung daftar dan mendukung Home/End', () => {
    expect(computeNextRovingIndex(2, 3, 'ArrowRight')).toBe(0);
    expect(computeNextRovingIndex(0, 3, 'ArrowLeft')).toBe(2);
    expect(computeNextRovingIndex(1, 3, 'Home')).toBe(0);
    expect(computeNextRovingIndex(1, 3, 'End')).toBe(2);
  });
});
