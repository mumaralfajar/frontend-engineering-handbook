// File: src/lib/backpressure-buffer.ts
export interface StockTick {
  readonly productId: string;
  readonly stock: number;
}

export class StockCoalescer {
  private readonly maxCapacity: number;
  private readonly latestByProduct = new Map<string, StockTick>();

  constructor(maxCapacity = 50) {
    this.maxCapacity = Math.max(1, maxCapacity);
  }

  push(tick: StockTick): void {
    if (this.latestByProduct.has(tick.productId)) {
      this.latestByProduct.delete(tick.productId);
    } else if (this.latestByProduct.size >= this.maxCapacity) {
      const oldestKey = this.latestByProduct.keys().next().value;
      if (oldestKey !== undefined) {
        this.latestByProduct.delete(oldestKey);
      }
    }
    this.latestByProduct.set(tick.productId, tick);
  }

  flush(): readonly StockTick[] {
    const out = Array.from(this.latestByProduct.values());
    this.latestByProduct.clear();
    return out;
  }

  size(): number {
    return this.latestByProduct.size;
  }
}

export function computeBackoffDelayMs(attempt: number, baseMs = 500, capMs = 15_000): number {
  const safeAttempt = Math.max(0, attempt);
  return Math.min(capMs, baseMs * 2 ** safeAttempt);
}
