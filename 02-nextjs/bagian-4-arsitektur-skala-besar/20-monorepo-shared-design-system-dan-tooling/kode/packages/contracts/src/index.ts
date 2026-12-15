// File: packages/contracts/src/index.ts
import { z } from 'zod';

export const PublicProductSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  priceIdr: z.number().int().positive(),
});

export type PublicProduct = z.infer<typeof PublicProductSchema>;

export function formatIdr(amount: number): string {
  if (!Number.isInteger(amount)) {
    throw new RangeError('Nominal IDR wajib integer (BR-02).');
  }
  return `Rp ${amount.toLocaleString('id-ID')}`;
}
