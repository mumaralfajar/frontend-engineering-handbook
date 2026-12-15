// File: src/booking-contract.ts
import { z } from 'zod';

const Schema = z.object({
  id: z.string().min(3),
  tenantSlug: z.string().endsWith('.antrerapi.test'),
  totalRupiah: z.number().int().nonnegative(),
});

export function parseBookingContract(input: unknown) {
  return Schema.parse(input);
}
