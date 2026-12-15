// File: src/shared/lib/currency.ts
export function formatRupiah(amountRupiah: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountRupiah);
}
