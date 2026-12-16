// File: src/server/dal/postgres-checkout-dal.ts
import 'server-only';

export interface PostgresPoolConfig {
  connectionString: string;
  maxConnections: number;
}

export interface BffCheckoutInput {
  idempotencyKey: string;
  productId: string;
  quantity: number;
}

export interface BffCheckoutOrder {
  orderId: string;
  productId: string;
  quantity: number;
  totalIdr: number;
  qrisPayload: string;
  deduplicated: boolean;
}

const DEFAULT_POSTGRES_URL =
  'postgres://postgres:postgres@localhost:55433/nusamarket';

const globalForPg = globalThis as typeof globalThis & {
  __capstonePgPoolConfig?: PostgresPoolConfig;
};

export function getPostgresPoolConfig(
  env: Record<string, string | undefined> = process.env
): PostgresPoolConfig {
  if (!globalForPg.__capstonePgPoolConfig) {
    const parsedMax = Number(env.DB_MAX_CONNECTIONS ?? '10');
    globalForPg.__capstonePgPoolConfig = {
      connectionString: env.DATABASE_URL?.trim() || DEFAULT_POSTGRES_URL,
      maxConnections:
        Number.isInteger(parsedMax) && parsedMax > 0 ? parsedMax : 10,
    };
  }
  return globalForPg.__capstonePgPoolConfig;
}

export class InMemoryPostgresBffRepo {
  private readonly stock = new Map<string, { priceIdr: number; qty: number }>([
    ['nm-01', { priceIdr: 85000, qty: 12 }],
    ['nm-02', { priceIdr: 420000, qty: 5 }],
  ]);
  private readonly idempotencyStore = new Map<string, BffCheckoutOrder>();

  async executeCheckout(input: BffCheckoutInput): Promise<BffCheckoutOrder> {
    const existing = this.idempotencyStore.get(input.idempotencyKey);
    if (existing) {
      return { ...existing, deduplicated: true };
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
    const order: BffCheckoutOrder = {
      orderId: `NM-M5-${this.idempotencyStore.size + 1}`,
      productId: input.productId,
      quantity: input.quantity,
      totalIdr,
      qrisPayload: `00020101021226NUSA520454995406${totalIdr}`,
      deduplicated: false,
    };
    this.idempotencyStore.set(input.idempotencyKey, order);
    return order;
  }

  getStock(productId: string): number {
    return this.stock.get(productId)?.qty ?? 0;
  }
}
