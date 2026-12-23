// File: test/postgres-checkout.integration.spec.ts
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { IdempotencyConflictError } from '../src/server/db/checkout-tx';
import { PgCheckoutRepo } from '../src/server/db/pg-checkout-repo';

const databaseUrl = process.env.DATABASE_URL;

describe.runIf(Boolean(databaseUrl))(
  'Modul 28 — Integrasi PostgreSQL nyata (PgCheckoutRepo)',
  () => {
    let pool: Pool;
    let repo: PgCheckoutRepo;

    beforeAll(async () => {
      pool = new Pool({ connectionString: databaseUrl });
      repo = new PgCheckoutRepo(pool);
      const schemaSql = await readFile(
        join(process.cwd(), 'sql', 'checkout-schema.sql'),
        'utf8',
      );
      await pool.query(schemaSql);
    });

    beforeEach(async () => {
      await pool.query('TRUNCATE TABLE orders');
      await pool.query(`UPDATE products SET stock_qty = 10 WHERE id = 'nm-01'`);
      await pool.query(`UPDATE products SET stock_qty = 4 WHERE id = 'nm-02'`);
    });

    afterAll(async () => {
      await pool.end();
    });

    it('menjalankan deduplikasi idempotency, menolak payload berbeda (409), dan mencegah oversell', async () => {
      const first = await repo.executeCheckout({
        idempotencyKey: 'pg-idem-01',
        productId: 'nm-01',
        quantity: 3,
      });
      const replay = await repo.executeCheckout({
        idempotencyKey: 'pg-idem-01',
        productId: 'nm-01',
        quantity: 3,
      });
      expect(first.deduplicated).toBe(false);
      expect(replay.deduplicated).toBe(true);
      expect(replay.orderId).toBe(first.orderId);

      await expect(
        repo.executeCheckout({
          idempotencyKey: 'pg-idem-01',
          productId: 'nm-01',
          quantity: 5,
        }),
      ).rejects.toBeInstanceOf(IdempotencyConflictError);

      const stockRes = await pool.query<{ stock_qty: number }>(
        `SELECT stock_qty FROM products WHERE id = 'nm-01'`,
      );
      expect(stockRes.rows[0]?.stock_qty).toBe(7);
    });
  },
);
