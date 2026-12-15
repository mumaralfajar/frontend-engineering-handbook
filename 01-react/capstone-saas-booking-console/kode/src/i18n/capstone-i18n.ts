// File: src/i18n/capstone-i18n.ts
import type { OutletTimeZone } from '../domain/antrerapi-data.ts';

export type CapstoneLocale = 'id' | 'en';

const DICT: Record<CapstoneLocale, Readonly<Record<string, string>>> = {
  id: {
    consoleTitle: 'Konsol AntreRapi',
    checkinAction: 'Check-In Pasien',
    offlineQueued: 'Tersimpan di antrean offline',
  },
  en: {
    consoleTitle: 'AntreRapi Console',
    checkinAction: 'Check-In Patient',
    offlineQueued: 'Saved in offline queue',
  },
};

const ZONE_LABEL: Record<OutletTimeZone, 'WIB' | 'WITA' | 'WIT'> = {
  'Asia/Jakarta': 'WIB',
  'Asia/Makassar': 'WITA',
  'Asia/Jayapura': 'WIT',
};

export function translateCapstone(locale: CapstoneLocale, key: string): string {
  return DICT[locale][key] ?? key;
}

export function formatCapstoneIdr(amountRupiah: number): string {
  if (!Number.isInteger(amountRupiah)) {
    throw new RangeError('Nominal IDR wajib integer agar bebas drift floating-point.');
  }
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountRupiah);
}

export function formatCapstoneOutletTime(isoUtc: string, timeZone: OutletTimeZone): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Timestamp ISO tidak valid: ${isoUtc}`);
  }
  const hhmm = new Intl.DateTimeFormat('id-ID', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  return `${hhmm} ${ZONE_LABEL[timeZone]}`;
}
