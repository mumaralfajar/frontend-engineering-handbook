// File: test/hidpi-canvas.test.ts
import { describe, expect, it } from 'vitest';
import { computeCanvasBackingSize } from '../src/hidpi-canvas.ts';

describe('Latihan 1 — Skala Backing Buffer Canvas HiDPI', () => {
  it('mengalikan dimensi CSS dengan devicePixelRatio minimal 1', () => {
    expect(computeCanvasBackingSize(400, 150, 2)).toEqual({ width: 800, height: 300 });
    expect(computeCanvasBackingSize(400, 150, 0.5)).toEqual({ width: 400, height: 150 });
  });
});
