// File: src/server/qris-checkout-dal.ts
import 'server-only';
import { getServerProductPriceById } from './catalog-dal';

export interface QrisInvoiceResult {
  readonly invoiceId: string;
  readonly productId: string;
  readonly quantity: number;
  readonly totalIdr: number;
  readonly status: 'WAITING_PAYMENT' | 'PAID';
  readonly deduplicated: boolean;
}

const invoiceByIdempotencyKey = new Map<string, QrisInvoiceResult>();
let invoiceCounter = 1;

export async function createIdempotentQrisInvoice(input: {
  readonly productId: string;
  readonly quantity: number;
  readonly idempotencyKey: string;
}): Promise<QrisInvoiceResult | null> {
  const existing = invoiceByIdempotencyKey.get(input.idempotencyKey);
  if (existing) {
    return { ...existing, deduplicated: true };
  }

  const unitPriceIdr = await getServerProductPriceById(input.productId);
  if (unitPriceIdr === null) {
    return null;
  }

  const totalIdr = unitPriceIdr * input.quantity;
  if (!Number.isInteger(totalIdr) || totalIdr <= 0) {
    return null;
  }

  const invoiceId = `QRIS-NM-${String(invoiceCounter).padStart(4, '0')}`;
  invoiceCounter += 1;

  const created: QrisInvoiceResult = {
    invoiceId,
    productId: input.productId,
    quantity: input.quantity,
    totalIdr,
    status: 'WAITING_PAYMENT',
    deduplicated: false,
  };
  invoiceByIdempotencyKey.set(input.idempotencyKey, created);
  return created;
}
