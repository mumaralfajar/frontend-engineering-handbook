// File: src/voucher-calc.ts
import { z } from 'zod';

const Schema = z.object({
  subtotalIdr: z.number().int().positive(),
  discountIdr: z.number().int().nonnegative(),
});

export function computeFinalIdr(input: unknown): number {
  const parsed = Schema.parse(input);
  return Math.max(0, parsed.subtotalIdr - parsed.discountIdr);
}
