// File: src/pricing.ts
export function calculateDiscountedTotal(priceRupiah: number, discountPercent: number): number {
  if (!Number.isInteger(priceRupiah) || priceRupiah < 0) {
    throw new Error('Harga wajib integer >= 0.');
  }
  if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) {
    throw new Error('Diskon harus 0..100%.');
  }
  return priceRupiah - Math.round((priceRupiah * discountPercent) / 100);
}
