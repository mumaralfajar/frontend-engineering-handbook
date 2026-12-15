// File: src/ui-whitelist.ts
import { z } from 'zod';

const BlockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), markdown: z.string().min(1) }),
  z.object({
    type: z.literal('product_card'),
    id: z.string().min(1),
    priceIdr: z.number().int().positive(),
  }),
]);

export function parseGenerativeUiBlock(input: unknown) {
  return BlockSchema.parse(input);
}
