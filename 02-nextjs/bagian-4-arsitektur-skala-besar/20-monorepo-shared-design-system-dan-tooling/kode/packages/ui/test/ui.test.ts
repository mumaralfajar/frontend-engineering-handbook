// File: packages/ui/test/ui.test.ts
import { describe, expect, it } from 'vitest';
import { PriceTag } from '../src/index';

describe('@nusamarket/ui', () => {
  it('mengekspor komponen PriceTag Server-compatible', () => {
    expect(typeof PriceTag).toBe('function');
  });
});
