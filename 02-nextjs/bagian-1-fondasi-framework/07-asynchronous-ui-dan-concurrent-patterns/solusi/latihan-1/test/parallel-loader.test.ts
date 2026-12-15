// File: test/parallel-loader.test.ts
import { describe, expect, it } from 'vitest';
import { loadProductAndPromoParallel } from '../src/parallel-loader.ts';

describe('Latihan 1 — Parallel Fetching Bebas Waterfall', () => {
  it('memulai kedua request bersamaan dan mengembalikan hasil tergabung', async () => {
    const order: string[] = [];
    const p1 = async () => {
      order.push('start-1');
      return 'Kopi Gayo';
    };
    const p2 = async () => {
      order.push('start-2');
      return 'Diskon 10%';
    };

    const res = await loadProductAndPromoParallel(p1, p2);
    expect(order).toEqual(['start-1', 'start-2']);
    expect(res).toEqual({ product: 'Kopi Gayo', promo: 'Diskon 10%' });
  });
});
