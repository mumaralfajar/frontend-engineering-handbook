// File: test/layer-direction.test.ts
import { describe, expect, it } from 'vitest';
import { checkLayerDirection } from '../src/layer-direction.ts';

describe('Latihan 1 · checkLayerDirection', () => {
  it('mengizinkan import ke layer lebih rendah dan menolak arah sebaliknya', () => {
    expect(checkLayerDirection('widgets', 'features')).toBe(true);
    expect(checkLayerDirection('entities', 'features')).toBe(false);
    expect(checkLayerDirection('features', 'features')).toBe(false);
  });
});
