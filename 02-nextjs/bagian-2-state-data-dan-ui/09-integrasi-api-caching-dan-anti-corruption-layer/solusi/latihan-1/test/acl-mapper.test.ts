// File: test/acl-mapper.test.ts
import { describe, expect, it } from 'vitest';
import { mapVendorProductToPublic } from '../src/acl-mapper';

describe('Latihan 1 — ACL Mapper Zod 4', () => {
  it('memangkas supplier_cost_idr dan menolak harga desimal', () => {
    const clean = mapVendorProductToPublic({
      product_id: 'NM-101',
      title_id: 'Kopi Gayo',
      unit_price_idr: 85000,
      supplier_cost_idr: 52000,
    });

    expect(clean).toEqual({ id: 'NM-101', title: 'Kopi Gayo', priceIdr: 85000 });
    expect('supplier_cost_idr' in (clean as unknown as Record<string, unknown>)).toBe(false);
    expect(() =>
      mapVendorProductToPublic({
        product_id: 'NM-101',
        title_id: 'Kopi Gayo',
        unit_price_idr: 85000.5,
        supplier_cost_idr: 52000,
      }),
    ).toThrow();
  });
});
