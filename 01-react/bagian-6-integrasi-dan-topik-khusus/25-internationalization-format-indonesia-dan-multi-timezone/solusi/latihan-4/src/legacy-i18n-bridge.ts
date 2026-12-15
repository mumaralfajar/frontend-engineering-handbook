// File: src/legacy-i18n-bridge.ts
export function migrateLegacyPriceString(rawRupiah: number): string {
  const safeInt = Math.round(rawRupiah);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(safeInt);
}
