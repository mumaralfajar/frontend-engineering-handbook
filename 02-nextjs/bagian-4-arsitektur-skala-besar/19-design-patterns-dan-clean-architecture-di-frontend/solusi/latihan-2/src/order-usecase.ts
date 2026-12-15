// File: src/order-usecase.ts
export interface PriceLookupPort {
  getPriceIdr(sku: string): Promise<number | null>;
}

export async function calculateOrderTotal(
  port: PriceLookupPort,
  sku: string,
  qty: number,
): Promise<number | null> {
  const unit = await port.getPriceIdr(sku);
  if (unit === null || qty <= 0) return null;
  return unit * qty;
}
