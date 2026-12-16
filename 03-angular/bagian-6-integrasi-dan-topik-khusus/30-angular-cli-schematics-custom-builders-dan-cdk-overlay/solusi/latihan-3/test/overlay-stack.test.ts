// File: test/overlay-stack.test.ts
import { describe, expect, it } from 'vitest';
import { computeOverlayStackZIndex } from '../src/overlay-stack';

describe('M30 Latihan 3 · Stacking Overlay z-index', () => {
  it('menaikkan z-index secara deterministik per lapisan modal aktif', () => {
    expect(computeOverlayStackZIndex(0)).toBe(1000);
    expect(computeOverlayStackZIndex(2)).toBe(1020);
  });
});
