// File: src/server/db/pg-checkout-repo.ts
import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import {
  type CheckoutInput,
  type CheckoutOrderResult,
  type CheckoutRepository,
  computeCheckoutFingerprint,
  IdempotencyConflictError,
} from './checkout-tx';

interface OrderRow {
  id: string;
  request_fingerprint: string;
  product_id: string;
  quantity: number;
  total_idr: number;
  qris_payload: string;
}

interface ProductRow {
  price_idr: number;
  stock_qty: number;
}

export class PgCheckoutRepo implements CheckoutRepository {
  constructor(private readonly pool: Pool) {}

  async executeCheckout(input: CheckoutInput): Promise<CheckoutOrderResult> {
    if (input.quantity <= 0) {
      throw new Error(`Kuantitas checkout harus positif untuk ${input.productId}`);
    }

    const fingerprint = computeCheckoutFingerprint(input);
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');

      const existingRes = await client.query<OrderRow>(
        `SELECT id, request_fingerprint, product_id, quantity, total_idr, qris_payload
         FROM orders
         WHERE idempotency_key = $1
         FOR UPDATE`,
        [input.idempotencyKey],
      );
      const existing = existingRes.rows[0];
      if (existing) {
        if (existing.request_fingerprint !== fingerprint) {
          throw new IdempotencyConflictError(
            `Idempotency-Key '${input.idempotencyKey}' sudah digunakan untuk payload berbeda (409 Conflict).`,
          );
        }
        await client.query('COMMIT');
        return {
          orderId: existing.id,
          productId: existing.product_id,
          quantity: existing.quantity,
          totalIdr: existing.total_idr,
          qrisPayload: existing.qris_payload,
          deduplicated: true,
        };
      }

      const productRes = await client.query<ProductRow>(
        `SELECT price_idr, stock_qty
         FROM products
         WHERE id = $1
         FOR UPDATE`,
        [input.productId],
      );
      const product = productRes.rows[0];
      if (!product) {
        throw new Error(`Produk tidak ditemukan: ${input.productId}`);
      }
      if (product.stock_qty < input.quantity) {
        throw new Error(`Stok tidak mencukupi untuk ${input.productId}`);
      }

      await client.query(
        `UPDATE products
         SET stock_qty = stock_qty - $1
         WHERE id = $2`,
        [input.quantity, input.productId],
      );

      const orderId = `ORD-${randomUUID().slice(0, 8).toUpperCase()}`;
      const totalIdr = product.price_idr * input.quantity;
      const qrisPayload = `00020101021226NUSA520454995406${totalIdr}`;

      await client.query(
        `INSERT INTO orders (
           id, idempotency_key, request_fingerprint, product_id, quantity, total_idr, qris_payload
         ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [orderId, input.idempotencyKey, fingerprint, input.productId, input.quantity, totalIdr, qrisPayload],
      );

      await client.query('COMMIT');
      return {
        orderId,
        productId: input.productId,
        quantity: input.quantity,
        totalIdr,
        qrisPayload,
        deduplicated: false,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}
