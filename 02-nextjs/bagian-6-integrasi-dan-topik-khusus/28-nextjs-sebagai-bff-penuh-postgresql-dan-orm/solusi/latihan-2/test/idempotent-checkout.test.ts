// File: test/idempotent-checkout.test.ts
import { describe, expect, it } from 'vitest';
import { executeIdempotentCheckout } from '../src/idempotent-checkout';

describe('Latihan 2 — Transaksi Checkout Idempoten', () => {
  it('tidak mengeksekusi ulang transaksi untuk key yang sama', () => {
    const store = new Map<string, { orderId: string; total: number }>();
    let runs = 0;
    const r1 = executeIdempotentCheckout(store, 'k1', () => ({
      orderId: `ORD-${++runs}`,
      total: 85000,
    }));
    const r2 = executeIdempotentCheckout(store, 'k1', () => ({
      orderId: `ORD-${++runs}`,
      total: 85000,
    }));
    expect(r1).toEqual(r2);
    expect(runs).toBe(1);
  });
});
