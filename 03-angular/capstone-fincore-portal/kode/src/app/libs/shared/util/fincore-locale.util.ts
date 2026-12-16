// File: src/app/libs/shared/util/fincore-locale.util.ts
export type IndonesiaBranchZone = 'WIB' | 'WITA' | 'WIT';

const ZONE_MAP: Record<IndonesiaBranchZone, string> = {
  WIB: 'Asia/Jakarta',
  WITA: 'Asia/Makassar',
  WIT: 'Asia/Jayapura',
};

export function formatIdrSafe(amount: number): string {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new Error('BR-02: Nominal rupiah wajib integer non-negatif.');
  }
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatIndonesiaTimezone(
  isoUtc: string,
  zone: IndonesiaBranchZone
): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    throw new Error('Timestamp ISO-8601 tidak valid.');
  }
  const time = new Intl.DateTimeFormat('id-ID', {
    timeZone: ZONE_MAP[zone],
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  return `${time} ${zone}`;
}

export function sanitizeAssistantHtml(rawHtml: string): string {
  return rawHtml
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son\w+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/\son\w+\s*=\s*[^\s>]+/gi, '')
    .replace(/javascript:/gi, 'blocked:');
}
