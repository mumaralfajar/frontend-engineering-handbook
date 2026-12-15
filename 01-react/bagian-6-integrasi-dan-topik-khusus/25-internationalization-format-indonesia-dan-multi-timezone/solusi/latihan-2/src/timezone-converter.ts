// File: src/timezone-converter.ts
export type OutletZone = 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura';

const LABEL: Record<OutletZone, string> = {
  'Asia/Jakarta': 'WIB',
  'Asia/Makassar': 'WITA',
  'Asia/Jayapura': 'WIT',
};

export function formatSlotWibWitaWit(isoUtc: string, zone: OutletZone): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError('Timestamp ISO tidak valid.');
  }
  const hhmm = new Intl.DateTimeFormat('id-ID', {
    timeZone: zone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  return `${hhmm} ${LABEL[zone]}`;
}
