// File: src/idr-formatter.ts
export function sumAndFormatIdr(itemsInRupiah: readonly number[]): string {
  let total = 0;
  for (const amount of itemsInRupiah) {
    if (!Number.isInteger(amount) || amount < 0) {
      throw new RangeError(`Nominal harus integer non-negatif: ${amount}`);
    }
    total += amount;
  }
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(total);
}
