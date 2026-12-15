// File: packages/contracts/src/index.ts
import { z } from 'zod';

export const TenantSlugSchema = z.enum([
  'salon-melati.antrerapi.test',
  'klinik-sehat.antrerapi.test',
]);

export const BookingContractSchema = z.object({
  id: z.string().min(3),
  tenantSlug: TenantSlugSchema,
  customerName: z.string().min(2),
  totalRupiah: z.number().int().nonnegative(),
  status: z.enum(['MENUNGGU', 'CHECKIN']),
});

export type BookingContract = z.infer<typeof BookingContractSchema>;

export function formatRupiah(amountRupiah: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountRupiah);
}
