// File: src/timezone-format.ts

export type IndonesiaZone = 'WIB' | 'WITA' | 'WIT';

const IANA: Record<IndonesiaZone, string> = {
  WIB: 'Asia/Jakarta',
  WITA: 'Asia/Makassar',
  WIT: 'Asia/Jayapura',
};

export function formatZonedDateTime(iso: string, zone: IndonesiaZone): string {
  const formatted = new Intl.DateTimeFormat('id-ID', {
    timeZone: IANA[zone],
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
  return `${formatted} ${zone}`;
}
