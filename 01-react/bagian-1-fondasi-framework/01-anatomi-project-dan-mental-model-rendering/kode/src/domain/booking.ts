// File: src/domain/booking.ts
export type IndonesiaTimeZone = 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura';

export interface OutletService {
  readonly serviceId: string;
  readonly name: string;
  readonly durationMinutes: number;
  readonly priceIdr: number;
  readonly activeStaffCount: number;
}

const ZONE_LABELS: Readonly<Record<IndonesiaTimeZone, string>> = {
  'Asia/Jakarta': 'WIB',
  'Asia/Makassar': 'WITA',
  'Asia/Jayapura': 'WIT',
};

export function formatRupiah(amountIdr: number): string {
  if (!Number.isSafeInteger(amountIdr) || amountIdr < 0) {
    throw new RangeError('Nominal IDR wajib bilangan bulat non-negatif.');
  }
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amountIdr);
}

export function formatSlotTime(isoUtc: string, timeZone: IndonesiaTimeZone): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Timestamp UTC tidak valid: ${isoUtc}`);
  }
  const timeText = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone,
  }).format(date);
  return `${timeText} ${ZONE_LABELS[timeZone]}`;
}

export function calculateOutletCapacity(services: readonly OutletService[]): {
  readonly totalServices: number;
  readonly totalActiveStaff: number;
  readonly totalRevenuePotentialIdr: number;
} {
  let totalActiveStaff = 0;
  let totalRevenuePotentialIdr = 0;
  for (const svc of services) {
    totalActiveStaff += svc.activeStaffCount;
    totalRevenuePotentialIdr += svc.priceIdr;
  }
  return {
    totalServices: services.length,
    totalActiveStaff,
    totalRevenuePotentialIdr,
  };
}
