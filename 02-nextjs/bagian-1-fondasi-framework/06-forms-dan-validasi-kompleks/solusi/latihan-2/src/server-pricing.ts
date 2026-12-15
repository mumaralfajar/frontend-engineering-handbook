// File: src/server-pricing.ts
const PRICE_BOOK: Readonly<Record<string, number>> = {
  'NM-101': 85000,
  'NM-102': 420000,
};

export function computeAuthoritativeSubtotal(productId: string, quantity: number): number {
  const unitPrice = PRICE_BOOK[productId];
  if (unitPrice === undefined) {
    throw new Error(`Produk tidak dikenal: ${productId}`);
  }
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new RangeError('Quantity harus integer >= 1.');
  }
  return unitPrice * quantity;
}
