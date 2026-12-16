// File: test/layer-order.test.ts
import { describe, expect, it } from 'vitest';
import { isValidLayerPrecedence } from '../src/layer-order.js';

describe('Latihan 2 · Cascade Layer Order', () => {
  it('menerima urutan base -> material -> utilities dan menolak urutan terbalik', () => {
    expect(isValidLayerPrecedence(['base', 'material', 'utilities'])).toBe(
      true
    );
    expect(isValidLayerPrecedence(['utilities', 'material', 'base'])).toBe(
      false
    );
  });
});
