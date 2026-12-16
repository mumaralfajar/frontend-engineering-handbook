// File: src/branch-timezone.ts
export type IndonesiaZone = 'WIB' | 'WITA' | 'WIT';

const ZONE_TO_IANA: Record<IndonesiaZone, string> = {
  WIB: 'Asia/Jakarta',
  WITA: 'Asia/Makassar',
  WIT: 'Asia/Jayapura',
};

export function formatBranchTimestamp(isoUtc: string, zone: IndonesiaZone): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    throw new Error('Timestamp UTC tidak valid.');
  }
  const time = new Intl.DateTimeFormat('id-ID', {
    timeZone: ZONE_TO_IANA[zone],
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  return `${time} ${zone}`;
}
