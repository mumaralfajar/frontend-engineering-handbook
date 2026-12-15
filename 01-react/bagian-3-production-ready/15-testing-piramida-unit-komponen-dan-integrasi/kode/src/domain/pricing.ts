// File: src/domain/pricing.ts
export function calculateServiceTotal(
  baseRupiah: number,
  addonsRupiah: readonly number[],
  discountPercent = 0,
): number {
  if (!Number.isInteger(baseRupiah) || baseRupiah < 0) {
    throw new Error('Tarif dasar wajib integer IDR >= 0.');
  }
  if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) {
    throw new Error('Diskon harus antara 0% sampai 100%.');
  }

  let subtotal = baseRupiah;
  for (const addon of addonsRupiah) {
    if (!Number.isInteger(addon) || addon < 0) {
      throw new Error('Add-on wajib integer IDR >= 0.');
    }
    subtotal += addon;
  }

  const discountAmount = Math.round((subtotal * discountPercent) / 100);
  return Math.max(0, subtotal - discountAmount);
}

export function formatRupiah(amountRupiah: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountRupiah);
}
