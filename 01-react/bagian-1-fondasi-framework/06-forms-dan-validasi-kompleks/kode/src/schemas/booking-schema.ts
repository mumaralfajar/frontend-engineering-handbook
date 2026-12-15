// File: src/schemas/booking-schema.ts
import { z } from 'zod';

export type OutletTimeZone = 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura';

export interface ServiceOption {
  id: string;
  label: string;
  basePriceRupiah: number;
}

export const SERVICE_CATALOG: readonly ServiceOption[] = [
  { id: 'svc-potong-cuci', label: 'Potong & Cuci Premium', basePriceRupiah: 120000 },
  { id: 'svc-creambath', label: 'Creambath Aromaterapi', basePriceRupiah: 185000 },
  { id: 'svc-konsultasi', label: 'Konsultasi Perawatan Kulit', basePriceRupiah: 250000 },
];

export function getServiceBasePrice(serviceId: string): number {
  const found = SERVICE_CATALOG.find((item) => item.id === serviceId);
  return found ? found.basePriceRupiah : 0;
}

export function calculateTotalRupiah(
  serviceId: string,
  addons: ReadonlyArray<{ priceRupiah: number }>,
): number {
  const base = getServiceBasePrice(serviceId);
  const addonSum = addons.reduce(
    (sum, item) => sum + (Number.isFinite(item.priceRupiah) ? item.priceRupiah : 0),
    0,
  );
  return base + addonSum;
}

export function formatRupiah(amountRupiah: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountRupiah);
}

export function maskPhoneNumber(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 8) {
    return rawPhone;
  }
  return `${digits.slice(0, 4)}-****-${digits.slice(-4)}`;
}

const addonItemSchema = z.object({
  name: z
    .string({ error: 'Nama layanan tambahan wajib diisi.' })
    .trim()
    .min(2, { error: 'Nama layanan tambahan minimal 2 karakter.' }),
  priceRupiah: z
    .number({ error: 'Harga layanan tambahan harus berupa angka rupiah.' })
    .int({ error: 'Harga rupiah harus bilangan bulat tanpa desimal.' })
    .min(10000, { error: 'Harga layanan tambahan minimal Rp10.000.' }),
});

export const bookingWizardSchema = z
  .object({
    serviceId: z.string({ error: 'Pilih layanan utama.' }).min(1, {
      error: 'Layanan utama wajib dipilih.',
    }),
    addons: z.array(addonItemSchema),
    dpRupiah: z
      .number({ error: 'Nominal uang muka (DP) harus berupa angka.' })
      .int({ error: 'Uang muka (DP) harus bilangan bulat rupiah.' })
      .min(0, { error: 'Uang muka (DP) tidak boleh negatif.' }),
    customerName: z
      .string({ error: 'Nama pelanggan wajib diisi.' })
      .trim()
      .min(2, { error: 'Nama pelanggan minimal 2 karakter.' }),
    customerPhone: z
      .string({ error: 'Nomor telepon wajib diisi.' })
      .trim()
      .regex(/^08\d{8,11}$/, {
        error: 'Nomor telepon harus diawali 08 dan berisi 10–13 digit.',
      }),
    outletTimeZone: z.enum(['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura'], {
      error: 'Zona waktu outlet tidak valid.',
    }),
    startMinute: z
      .number({ error: 'Jam mulai wajib berupa angka menit.' })
      .int({ error: 'Jam mulai harus bilangan bulat.' })
      .min(540, { error: 'Outlet buka mulai 09:00 (540 menit).' })
      .max(1200, { error: 'Jam mulai maksimal 20:00 (1200 menit).' }),
    endMinute: z
      .number({ error: 'Jam selesai wajib berupa angka menit.' })
      .int({ error: 'Jam selesai harus bilangan bulat.' })
      .min(570, { error: 'Jam selesai minimal 09:30 (570 menit).' })
      .max(1260, { error: 'Outlet tutup pukul 21:00 (1260 menit).' }),
  })
  .superRefine((data, ctx) => {
    const totalRupiah = calculateTotalRupiah(data.serviceId, data.addons);
    if (data.dpRupiah > totalRupiah) {
      ctx.addIssue({
        code: 'custom',
        path: ['dpRupiah'],
        message: `Uang muka (${formatRupiah(data.dpRupiah)}) melebihi total tagihan (${formatRupiah(totalRupiah)}).`,
      });
    }
    if (data.endMinute <= data.startMinute) {
      ctx.addIssue({
        code: 'custom',
        path: ['endMinute'],
        message: 'Jam selesai harus lebih besar dari jam mulai.',
      });
    }
  });

export type BookingWizardValues = z.infer<typeof bookingWizardSchema>;
