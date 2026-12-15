// File: test/ui-whitelist.test.ts
import { describe, expect, it } from 'vitest';
import { parseGenerativeUiBlock } from '../src/ui-whitelist';

describe('Latihan 3 — Whitelist Generative UI', () => {
  it('menerima product_card dan menolak tipe berbahaya', () => {
    expect(
      parseGenerativeUiBlock({ type: 'product_card', id: 'nm-01', priceIdr: 50000 }).type
    ).toBe('product_card');
    expect(() =>
      parseGenerativeUiBlock({ type: 'script_tag', code: 'alert(1)' })
    ).toThrow();
  });
});
