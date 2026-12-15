// File: test/fsd-order.test.ts
import { describe, expect, it } from 'vitest';
import { isAllowedLayerImport } from '../src/fsd-order';

describe('Latihan 1 — Arah Import FSD', () => {
  it('mengizinkan features -> entities dan menolak entities -> features', () => {
    expect(isAllowedLayerImport('features', 'entities')).toBe(true);
    expect(isAllowedLayerImport('entities', 'features')).toBe(false);
  });
});
