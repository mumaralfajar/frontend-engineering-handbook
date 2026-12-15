// File: test/order-usecase.test.ts
import { describe, expect, it } from 'vitest';
import { calculateOrderTotal } from '../src/order-usecase';

describe('Latihan 2 — Use-Case & Repository Port', () => {
  it('menghitung total tanpa dependensi Next.js', async () => {
    const port = { getPriceIdr: async (sku: string) => (sku === 'KOPI' ? 85000 : null) };
    expect(await calculateOrderTotal(port, 'KOPI', 3)).toBe(255000);
    expect(await calculateOrderTotal(port, 'NONE', 1)).toBeNull();
  });
});
