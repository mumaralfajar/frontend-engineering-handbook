// File: test/bff-postgres-tx.test.ts
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { InMemoryPostgresCheckoutRepo } from '../src/server/db/checkout-tx';
import { getDbPoolConfig } from '../src/server/db/pool-singleton';
import { POST as checkoutPost } from '../src/app/api/checkout/route';

describe('Modul 28 — BFF PostgreSQL, Singleton Pool & Transaksi Idempoten', () => {
  it('mengembalikan instance singleton pool yang sama dan default port 55433 infra', () => {
    const first = getDbPoolConfig();
    const second = getDbPoolConfig();
    expect(first).toBe(second);
    expect(first.connectionString).toContain('55433');
  });

  it('mendeduplikasi transaksi berdasarkan idempotencyKey tanpa memotong stok dua kali', async () => {
    const repo = new InMemoryPostgresCheckoutRepo();
    const first = await repo.executeCheckout({
      idempotencyKey: 'idem-001',
      productId: 'nm-01',
      quantity: 3,
    });
    const replay = await repo.executeCheckout({
      idempotencyKey: 'idem-001',
      productId: 'nm-01',
      quantity: 3,
    });

    expect(first.deduplicated).toBe(false);
    expect(replay.deduplicated).toBe(true);
    expect(replay.orderId).toBe(first.orderId);
    expect(repo.getStock('nm-01')).toBe(7);

    await expect(
      repo.executeCheckout({
        idempotencyKey: 'idem-001',
        productId: 'nm-01',
        quantity: 1,
      })
    ).rejects.toThrow(/409 Conflict/);

    await expect(
      repo.executeCheckout({
        idempotencyKey: 'idem-002',
        productId: 'nm-01',
        quantity: 99,
      })
    ).rejects.toThrow(/Stok tidak mencukupi/);
  });

  it('endpoint POST /api/checkout mengembalikan 409 jika idempotency-key dipakai ulang dengan payload berbeda', async () => {
    const firstReq = new NextRequest('https://nusamarket.test/api/checkout', {
      method: 'POST',
      headers: { 'idempotency-key': 'conflict-check-01' },
      body: JSON.stringify({ productId: 'nm-01', quantity: 1 }),
    });
    expect((await checkoutPost(firstReq)).status).toBe(200);

    const mismatchReq = new NextRequest('https://nusamarket.test/api/checkout', {
      method: 'POST',
      headers: { 'idempotency-key': 'conflict-check-01' },
      body: JSON.stringify({ productId: 'nm-01', quantity: 2 }),
    });
    expect((await checkoutPost(mismatchReq)).status).toBe(409);
  });

  it('endpoint POST /api/checkout memvalidasi Idempotency-Key dan mengembalikan QRIS payload', async () => {
    const missingKey = new NextRequest('https://nusamarket.test/api/checkout', {
      method: 'POST',
      body: JSON.stringify({ productId: 'nm-01', quantity: 1 }),
    });
    expect((await checkoutPost(missingKey)).status).toBe(400);

    const validReq = new NextRequest('https://nusamarket.test/api/checkout', {
      method: 'POST',
      headers: { 'idempotency-key': 'qris-101' },
      body: JSON.stringify({ productId: 'nm-01', quantity: 2 }),
    });
    const res = await checkoutPost(validReq);
    const json = (await res.json()) as { order: { totalIdr: number; qrisPayload: string } };
    expect(res.status).toBe(200);
    expect(json.order.totalIdr).toBe(170000);
    expect(json.order.qrisPayload).toContain('NUSA');
  });
});
