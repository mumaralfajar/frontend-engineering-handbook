// File: src/acl-mapper.ts
import { z } from 'zod';

const VendorDtoSchema = z.object({
  product_id: z.string().min(1),
  title_id: z.string().min(1),
  unit_price_idr: z.number().int().positive(),
  supplier_cost_idr: z.number().int().nonnegative(),
});

export interface CleanProductDto {
  readonly id: string;
  readonly title: string;
  readonly priceIdr: number;
}

export function mapVendorProductToPublic(raw: unknown): CleanProductDto {
  const dto = VendorDtoSchema.parse(raw);
  return {
    id: dto.product_id,
    title: dto.title_id,
    priceIdr: dto.unit_price_idr,
  };
}
