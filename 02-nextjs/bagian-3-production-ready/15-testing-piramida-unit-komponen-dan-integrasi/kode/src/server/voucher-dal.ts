// File: src/server/voucher-dal.ts
import 'server-only';

const VOUCHERS: Record<string, number> = {
  GAYO15: 15000,
  SIKKA30: 30000,
};

export function calculateDiscountedTotalIdr(subtotalIdr: number, voucherCode?: string): number {
  if (!Number.isInteger(subtotalIdr) || subtotalIdr <= 0) {
    throw new RangeError('Subtotal harus integer IDR positif (BR-02).');
  }
  const normalized = voucherCode?.trim().toUpperCase();
  const discount = normalized ? (VOUCHERS[normalized] ?? 0) : 0;
  return Math.max(0, subtotalIdr - discount);
}
