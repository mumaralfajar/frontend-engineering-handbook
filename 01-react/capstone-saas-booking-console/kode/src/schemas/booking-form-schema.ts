// File: src/schemas/booking-form-schema.ts
import { z } from 'zod';
import { SERVICE_CATALOG, formatRupiah } from '../domain/antrerapi-data.ts';

export function calculateBookingTotal(
  serviceId: string,
  addons: ReadonlyArray<{ priceRupiah: number }>,
): number {
  const service = SERVICE_CATALOG.find((item) => item.id === serviceId);
  const base = service ? service.priceRupiah : 0;
  const addonTotal = addons.reduce(
    (sum, item) => sum + (Number.isFinite(item.priceRupiah) ? item.priceRupiah : 0),
    0,
  );
  return base + addonTotal;
}

export const bookingFormSchema = z
  .object({
    serviceId: z.string({ error: 'Pilih layanan utama.' }).min(1, {
      error: 'Layanan utama wajib dipilih.',
    }),
    addons: z.array(
      z.object({
        name: z.string({ error: 'Nama tambahan wajib diisi.' }).trim().min(2, {
          error: 'Nama tambahan minimal 2 karakter.',
        }),
        priceRupiah: z
          .number({ error: 'Harga tambahan wajib angka.' })
          .int({ error: 'Harga tambahan harus bilangan bulat.' })
          .min(10000, { error: 'Harga tambahan minimal Rp10.000.' }),
      }),
    ),
    dpRupiah: z
      .number({ error: 'DP wajib berupa angka.' })
      .int({ error: 'DP harus bilangan bulat rupiah.' })
      .min(0, { error: 'DP tidak boleh negatif.' }),
    customerName: z.string({ error: 'Nama pelanggan wajib diisi.' }).trim().min(2, {
      error: 'Nama pelanggan minimal 2 karakter.',
    }),
    customerPhone: z
      .string({ error: 'Nomor telepon wajib diisi.' })
      .trim()
      .regex(/^08\d{8,11}$/, {
        error: 'Nomor telepon harus diawali 08 (10–13 digit).',
      }),
    slotLabel: z.string({ error: 'Pilih slot waktu.' }).min(1, {
      error: 'Slot waktu wajib dipilih.',
    }),
  })
  .superRefine((data, ctx) => {
    const total = calculateBookingTotal(data.serviceId, data.addons);
    if (data.dpRupiah > total) {
      ctx.addIssue({
        code: 'custom',
        path: ['dpRupiah'],
        message: `DP (${formatRupiah(data.dpRupiah)}) melebihi total (${formatRupiah(total)}).`,
      });
    }
  });

export type BookingFormValues = z.infer<typeof bookingFormSchema>;
