// File: src/server/upstream-acl.ts
import 'server-only';
import { z } from 'zod';

const VendorProductSchema = z.object({
  product_id: z.string().min(1),
  product_name: z.string().min(1),
  category_slug: z.enum(['kopi', 'kriya', 'kuliner']),
  unit_price_idr: z.number().int().positive(),
  supplier_cost_idr: z.number().int().nonnegative(),
});

export interface PublicCatalogItem {
  readonly id: string;
  readonly name: string;
  readonly category: 'kopi' | 'kriya' | 'kuliner';
  readonly priceIdr: number;
}

export interface ProblemDetails {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail: string;
  readonly instance: string;
}

export function mapVendorCatalogToPublic(rawList: readonly unknown[]): readonly PublicCatalogItem[] {
  return rawList.map((raw) => {
    const parsed = VendorProductSchema.parse(raw);
    return {
      id: parsed.product_id,
      name: parsed.product_name,
      category: parsed.category_slug,
      priceIdr: parsed.unit_price_idr,
    };
  });
}

export function createProblemDetails(params: ProblemDetails): ProblemDetails {
  return params;
}
