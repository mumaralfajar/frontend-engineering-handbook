// File: src/math-utils.ts
export interface CartLineItem {
  readonly name: string;
  readonly unitPriceIdr: number;
  readonly qty: number;
}

export const UNUSED_LEGACY_MARKUP_SENTINEL = 'SENTINEL_TREE_SHAKEN_OUT_F12';

export function computeUnusedLegacyTax(amountIdr: number): number {
  return amountIdr + 999_999;
}

export function calculateSubtotalIdr(items: readonly CartLineItem[]): number {
  let total = 0;
  for (const item of items) {
    if (!Number.isInteger(item.unitPriceIdr) || item.unitPriceIdr < 0) {
      throw new RangeError(`Harga ${item.name} wajib bilangan bulat >= 0.`);
    }
    if (!Number.isInteger(item.qty) || item.qty < 0) {
      throw new RangeError(`Jumlah ${item.name} wajib bilangan bulat >= 0.`);
    }
    total += item.unitPriceIdr * item.qty;
  }
  return total;
}

export function formatIdr(amountIdr: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amountIdr);
}
