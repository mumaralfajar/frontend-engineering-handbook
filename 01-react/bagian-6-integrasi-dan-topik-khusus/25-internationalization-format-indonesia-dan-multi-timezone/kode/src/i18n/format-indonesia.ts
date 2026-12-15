// File: src/i18n/format-indonesia.ts
import type { SupportedLocale } from './dictionaries.ts';

export type IndonesianTimeZone = 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura';

const TIMEZONE_LABEL: Record<IndonesianTimeZone, 'WIB' | 'WITA' | 'WIT'> = {
  'Asia/Jakarta': 'WIB',
  'Asia/Makassar': 'WITA',
  'Asia/Jayapura': 'WIT',
};

export function formatIdrFromRupiah(amount: bigint | number): string {
  if (typeof amount === 'number' && !Number.isInteger(amount)) {
    throw new RangeError('Nominal Rupiah harus bilangan bulat agar bebas drift floating-point.');
  }
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatOutletDateTime(
  isoUtc: string,
  timeZone: IndonesianTimeZone,
  locale: SupportedLocale,
): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Timestamp ISO tidak valid: ${isoUtc}`);
  }

  const localeTag = locale === 'id' ? 'id-ID' : 'en-GB';
  const datePart = new Intl.DateTimeFormat(localeTag, {
    timeZone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);

  const timePart = new Intl.DateTimeFormat('id-ID', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);

  return `${datePart}, ${timePart} ${TIMEZONE_LABEL[timeZone]}`;
}
