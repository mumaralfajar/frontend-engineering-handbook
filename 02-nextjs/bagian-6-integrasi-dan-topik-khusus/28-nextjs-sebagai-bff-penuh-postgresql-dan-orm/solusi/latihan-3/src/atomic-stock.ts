// File: src/atomic-stock.ts

export function reserveStockAtomically(
  inventory: Map<string, number>,
  productId: string,
  qty: number
): number {
  const current = inventory.get(productId) ?? 0;
  if (qty <= 0 || current < qty) {
    throw new Error('Stok tidak mencukupi.');
  }
  const next = current - qty;
  inventory.set(productId, next);
  return next;
}
