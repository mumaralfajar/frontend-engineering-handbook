// File: src/server/db/checkout-tx.ts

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

export class InMemoryPostgresCheckoutRepo implements CheckoutRepository {
  private readonly stock = new Map<string, { priceIdr: number; qty: number }>([
    ['nm-01', { priceIdr: 85000, qty: 10 }],
    ['nm-02', { priceIdr: 420000, qty: 4 }],
  ]);
  private readonly idempotencyStore = new Map<string, CheckoutOrderResult>();

  async executeCheckout(input: CheckoutInput): Promise<CheckoutOrderResult> {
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
    const created: CheckoutOrderResult = {
      orderId: `ORD-${this.idempotencyStore.size + 101}`,
      productId: input.productId,
      quantity: input.quantity,
      totalIdr,
      qrisPayload: `00020101021226NUSA520454995406${totalIdr}`,
      deduplicated: false,
    };
    this.idempotencyStore.set(input.idempotencyKey, created);
    return created;
  }

  getStock(productId: string): number {
    return this.stock.get(productId)?.qty ?? 0;
  }
}
