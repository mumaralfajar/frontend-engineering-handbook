// File: src/domain/slot-search-api.ts
export type TenantSlug = 'salon-melati.antrerapi.test' | 'klinik-sehat.antrerapi.test';

export interface SlotRecord {
  id: string;
  tenantSlug: TenantSlug;
  customerName: string;
  customerPhone: string;
  serviceName: string;
  stylistName: string;
  priceRupiah: number;
  startIsoUtc: string;
  timeZone: 'Asia/Jakarta' | 'Asia/Makassar';
}

export const SLOT_CATALOG: readonly SlotRecord[] = [
  {
    id: 'slot-101',
    tenantSlug: 'salon-melati.antrerapi.test',
    customerName: 'Ayu Lestari',
    customerPhone: '081234568901',
    serviceName: 'Potong & Cuci Premium',
    stylistName: 'Rani',
    priceRupiah: 120000,
    startIsoUtc: '2026-12-16T03:00:00.000Z',
    timeZone: 'Asia/Jakarta',
  },
  {
    id: 'slot-102',
    tenantSlug: 'salon-melati.antrerapi.test',
    customerName: 'Budi Santoso',
    customerPhone: '081398765432',
    serviceName: 'Creambath Aromaterapi',
    stylistName: 'Dimas',
    priceRupiah: 185000,
    startIsoUtc: '2026-12-16T04:30:00.000Z',
    timeZone: 'Asia/Jakarta',
  },
  {
    id: 'slot-201',
    tenantSlug: 'klinik-sehat.antrerapi.test',
    customerName: 'Citra Wijaya',
    customerPhone: '081122334455',
    serviceName: 'Konsultasi Perawatan Kulit',
    stylistName: 'dr. Nadia',
    priceRupiah: 250000,
    startIsoUtc: '2026-12-16T02:00:00.000Z',
    timeZone: 'Asia/Makassar',
  },
];

export function formatRupiah(amountRupiah: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountRupiah);
}

export function formatSlotTime(isoUtc: string, timeZone: 'Asia/Jakarta' | 'Asia/Makassar'): string {
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
    hour12: false,
  }).format(new Date(isoUtc));
}

export function maskPhoneNumber(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 8) {
    return rawPhone;
  }
  return `${digits.slice(0, 4)}-****-${digits.slice(-4)}`;
}

export type SlotSearchFetcher = (params: {
  tenantSlug: TenantSlug;
  query: string;
  signal: AbortSignal;
}) => Promise<readonly SlotRecord[]>;

export function defaultSearchSlots({
  tenantSlug,
  query,
  signal,
}: {
  tenantSlug: TenantSlug;
  query: string;
  signal: AbortSignal;
}): Promise<readonly SlotRecord[]> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Pencarian dibatalkan', 'AbortError'));
      return;
    }

    const timerId = setTimeout(() => {
      const normalized = query.trim().toLowerCase();
      const matched = SLOT_CATALOG.filter((item) => {
        if (item.tenantSlug !== tenantSlug) {
          return false;
        }
        if (normalized.length === 0) {
          return true;
        }
        return (
          item.customerName.toLowerCase().includes(normalized) ||
          item.serviceName.toLowerCase().includes(normalized) ||
          item.stylistName.toLowerCase().includes(normalized)
        );
      });
      resolve(matched);
    }, 30);

    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timerId);
        reject(new DOMException('Pencarian dibatalkan', 'AbortError'));
      },
      { once: true },
    );
  });
}

const slotDetailPromiseCache = new Map<string, Promise<SlotRecord>>();

export function getSlotDetailPromise(
  tenantSlug: TenantSlug,
  slotId: string,
  loader?: (tenantSlug: TenantSlug, slotId: string) => Promise<SlotRecord>,
): Promise<SlotRecord> {
  const cacheKey = `${tenantSlug}:${slotId}`;
  const cached = slotDetailPromiseCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const nextPromise = loader
    ? loader(tenantSlug, slotId)
    : Promise.resolve().then(() => {
        const found = SLOT_CATALOG.find(
          (item) => item.tenantSlug === tenantSlug && item.id === slotId,
        );
        if (!found) {
          throw new Error(`Slot ${slotId} tidak ditemukan pada tenant ${tenantSlug}.`);
        }
        return found;
      });

  slotDetailPromiseCache.set(cacheKey, nextPromise);
  return nextPromise;
}

export function clearSlotDetailCache(tenantSlug?: TenantSlug, slotId?: string): void {
  if (tenantSlug && slotId) {
    slotDetailPromiseCache.delete(`${tenantSlug}:${slotId}`);
    return;
  }
  slotDetailPromiseCache.clear();
}
