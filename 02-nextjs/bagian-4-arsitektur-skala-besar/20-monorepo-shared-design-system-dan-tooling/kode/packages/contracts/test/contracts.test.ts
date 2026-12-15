// File: packages/contracts/test/contracts.test.ts
import { describe, expect, it } from 'vitest';
import { formatIdr, PublicProductSchema } from '../src/index';

describe('@nusamarket/contracts', () => {
  it('memvalidasi skema produk dan memformat integer IDR', () => {
    const parsed = PublicProductSchema.parse({
      id: 'NM-101',
      name: 'Kopi Gayo',
      priceIdr: 85000,
    });
    expect(parsed.priceIdr).toBe(85000);
    expect(formatIdr(85000)).toContain('85.000');
  });
});
