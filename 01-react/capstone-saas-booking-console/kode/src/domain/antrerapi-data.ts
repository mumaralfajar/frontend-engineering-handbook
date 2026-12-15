// File: src/domain/antrerapi-data.ts
export type TenantSlug = 'salon-melati.antrerapi.test' | 'klinik-sehat.antrerapi.test';
export type TenantRole = 'OWNER' | 'ADMIN' | 'STAFF';
export type BookingStatus = 'MENUNGGU' | 'CHECKIN' | 'SELESAI';
export type OutletTimeZone = 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura';

export interface TenantInfo {
  slug: TenantSlug;
  name: string;
  timeZone: OutletTimeZone;
  staffList: readonly string[];
}

export interface BookingItem {
  id: string;
  tenantSlug: TenantSlug;
  customerName: string;
  customerPhone: string;
  serviceName: string;
  staffName: string;
  status: BookingStatus;
  totalRupiah: number;
  dpRupiah: number;
  startIsoUtc: string;
}

export interface ServiceCatalogItem {
  id: string;
  name: string;
  priceRupiah: number;
}

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  alternativeSlots?: readonly string[];
}

export const TENANTS: Record<TenantSlug, TenantInfo> = {
  'salon-melati.antrerapi.test': {
    slug: 'salon-melati.antrerapi.test',
    name: 'Salon Melati (Jakarta)',
    timeZone: 'Asia/Jakarta',
    staffList: ['Rani', 'Dimas'],
  },
  'klinik-sehat.antrerapi.test': {
    slug: 'klinik-sehat.antrerapi.test',
    name: 'Klinik Sehat (Makassar)',
    timeZone: 'Asia/Makassar',
    staffList: ['dr. Nadia', 'Sinta'],
  },
};

export const SERVICE_CATALOG: readonly ServiceCatalogItem[] = [
  { id: 'svc-potong-cuci', name: 'Potong & Cuci Premium', priceRupiah: 120000 },
  { id: 'svc-creambath', name: 'Creambath Aromaterapi', priceRupiah: 185000 },
  { id: 'svc-konsultasi', name: 'Konsultasi Perawatan Kulit', priceRupiah: 250000 },
];

export const INITIAL_BOOKINGS: readonly BookingItem[] = [
  {
    id: 'AR-101',
    tenantSlug: 'salon-melati.antrerapi.test',
    customerName: 'Ayu Lestari',
    customerPhone: '081234568901',
    serviceName: 'Potong & Cuci Premium',
    staffName: 'Rani',
    status: 'MENUNGGU',
    totalRupiah: 155000,
    dpRupiah: 50000,
    startIsoUtc: '2026-12-16T03:00:00.000Z',
  },
  {
    id: 'AR-102',
    tenantSlug: 'salon-melati.antrerapi.test',
    customerName: 'Budi Santoso',
    customerPhone: '081398765432',
    serviceName: 'Creambath Aromaterapi',
    staffName: 'Dimas',
    status: 'CHECKIN',
    totalRupiah: 185000,
    dpRupiah: 100000,
    startIsoUtc: '2026-12-16T04:30:00.000Z',
  },
  {
    id: 'AR-201',
    tenantSlug: 'klinik-sehat.antrerapi.test',
    customerName: 'Citra Wijaya',
    customerPhone: '081122334455',
    serviceName: 'Konsultasi Perawatan Kulit',
    staffName: 'dr. Nadia',
    status: 'MENUNGGU',
    totalRupiah: 250000,
    dpRupiah: 100000,
    startIsoUtc: '2026-12-16T02:00:00.000Z',
  },
];

export function formatRupiah(amountRupiah: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountRupiah);
}

export function formatOutletTime(isoUtc: string, timeZone: OutletTimeZone): string {
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
    hour12: false,
  }).format(new Date(isoUtc));
}

export function formatCustomerPhone(rawPhone: string, role: TenantRole): string {
  if (role === 'OWNER') {
    return rawPhone;
  }
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 8) {
    return rawPhone;
  }
  return `${digits.slice(0, 4)}-****-${digits.slice(-4)}`;
}

export type BookingSearchFetcher = (params: {
  tenantSlug: TenantSlug;
  query: string;
  signal: AbortSignal;
}) => Promise<readonly BookingItem[]>;

export function searchBookingsAsync({
  tenantSlug,
  query,
  signal,
}: {
  tenantSlug: TenantSlug;
  query: string;
  signal: AbortSignal;
}): Promise<readonly BookingItem[]> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Pencarian dibatalkan', 'AbortError'));
      return;
    }

    const timer = setTimeout(() => {
      const normalized = query.trim().toLowerCase();
      const filtered = INITIAL_BOOKINGS.filter((item) => {
        if (item.tenantSlug !== tenantSlug) {
          return false;
        }
        if (!normalized) {
          return true;
        }
        return (
          item.customerName.toLowerCase().includes(normalized) ||
          item.serviceName.toLowerCase().includes(normalized) ||
          item.staffName.toLowerCase().includes(normalized)
        );
      });
      resolve(filtered);
    }, 25);

    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new DOMException('Pencarian dibatalkan', 'AbortError'));
      },
      { once: true },
    );
  });
}

const bookingDetailCache = new Map<string, Promise<BookingItem>>();

export function getBookingDetailPromise(tenantSlug: TenantSlug, bookingId: string): Promise<BookingItem> {
  const key = `${tenantSlug}:${bookingId}`;
  const cached = bookingDetailCache.get(key);
  if (cached) {
    return cached;
  }

  const next = Promise.resolve().then(() => {
    const found = INITIAL_BOOKINGS.find(
      (item) => item.tenantSlug === tenantSlug && item.id === bookingId,
    );
    if (!found) {
      throw new Error(`Booking ${bookingId} tidak ditemukan pada tenant ${tenantSlug}.`);
    }
    return found;
  });

  bookingDetailCache.set(key, next);
  return next;
}

export function clearBookingDetailCache(): void {
  bookingDetailCache.clear();
}

export interface CreateBookingPayload {
  tenantSlug: TenantSlug;
  idempotencyKey: string;
  slotLabel: string;
  customerName: string;
  totalRupiah: number;
  dpRupiah: number;
}

export type CreateBookingSubmitter = (payload: CreateBookingPayload) => Promise<
  | { ok: true; bookingCode: string; slotLabel: string }
  | { ok: false; problem: ProblemDetails }
>;

let bookingSeq = 300;

export async function defaultCreateBookingSubmitter(
  payload: CreateBookingPayload,
): Promise<
  | { ok: true; bookingCode: string; slotLabel: string }
  | { ok: false; problem: ProblemDetails }
> {
  if (payload.slotLabel === '10:00') {
    return {
      ok: false,
      problem: {
        type: 'https://antrerapi.test/errors/slot-conflict',
        title: 'Slot sudah terisi',
        status: 409,
        detail: `Slot ${payload.slotLabel} pada ${payload.tenantSlug} baru saja dipesan operator lain.`,
        alternativeSlots: ['10:30', '11:30'],
      },
    };
  }

  bookingSeq += 1;
  return {
    ok: true,
    bookingCode: `AR-${bookingSeq}`,
    slotLabel: payload.slotLabel,
  };
}
