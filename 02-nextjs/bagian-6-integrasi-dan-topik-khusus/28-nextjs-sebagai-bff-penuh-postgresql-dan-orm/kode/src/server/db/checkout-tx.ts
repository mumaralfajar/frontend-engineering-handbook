// File: src/server/db/checkout-tx.ts
import { createHash } from 'node:crypto';

export interface CheckoutInput {
  idempotencyKey: string;
  productId: string;
  quantity: number;
}

export interface CheckoutOrderResult {
  orderId: string;
  productId: string;
  quantity: number;
  totalIdr: number;
  qrisPayload: string;
  deduplicated: boolean;
}

export interface CheckoutRepository {
  executeCheckout(input: CheckoutInput): Promise<CheckoutOrderResult>;
}

export class IdempotencyConflictError extends Error {
  readonly status = 409;

  constructor(message: string) {
    super(message);
    this.name = 'IdempotencyConflictError';
  }
}

export function computeCheckoutFingerprint(input: Pick<CheckoutInput, 'productId' | 'quantity'>): string {
  const canonical = JSON.stringify({
    productId: input.productId,
    quantity: input.quantity,
  });
  return createHash('sha256').update(canonical).digest('hex');
}

interface StoredIdempotencyRecord {
  readonly fingerprint: string;
  readonly result: CheckoutOrderResult;
}

/**
 * Simulator offline in-memory untuk unit test tanpa database PostgreSQL aktif.
 * Untuk adapter PostgreSQL nyata, gunakan `PgCheckoutRepo` di `src/server/db/pg-checkout-repo.ts`
 * bersama skema `sql/checkout-schema.sql`.
 */
export class InMemoryPostgresCheckoutRepo implements CheckoutRepository {
  private readonly stock = new Map<string, { priceIdr: number; qty: number }>([
    ['nm-01', { priceIdr: 85000, qty: 10 }],
    ['nm-02', { priceIdr: 420000, qty: 4 }],
  ]);
  private readonly idempotencyStore = new Map<string, StoredIdempotencyRecord>();

  async executeCheckout(input: CheckoutInput): Promise<CheckoutOrderResult> {
    const fingerprint = computeCheckoutFingerprint(input);
    const existing = this.idempotencyStore.get(input.idempotencyKey);
    if (existing) {
      if (existing.fingerprint !== fingerprint) {
        throw new IdempotencyConflictError(
          `Idempotency-Key '${input.idempotencyKey}' sudah digunakan untuk payload berbeda (409 Conflict).`,
        );
      }
      return { ...existing.result, deduplicated: true };
    }

    const item = this.stock.get(input.productId);
    if (!item) {
      throw new Error(`Produk tidak ditemukan: ${input.productId}`);
    }
    if (input.quantity <= 0 || item.qty < input.quantity) {
      throw new Error(`Stok tidak mencukupi untuk ${input.productId}`);
    }

    item.qty -= input.quantity;
    const totalIdr = item.priceIdr * input.quantity;
    const created: CheckoutOrderResult = {
      orderId: `ORD-${this.idempotencyStore.size + 101}`,
      productId: input.productId,
      quantity: input.quantity,
      totalIdr,
      qrisPayload: `00020101021226NUSA520454995406${totalIdr}`,
      deduplicated: false,
    };
    this.idempotencyStore.set(input.idempotencyKey, {
      fingerprint,
      result: created,
    });
    return created;
  }

  getStock(productId: string): number {
    return this.stock.get(productId)?.qty ?? 0;
  }
}
