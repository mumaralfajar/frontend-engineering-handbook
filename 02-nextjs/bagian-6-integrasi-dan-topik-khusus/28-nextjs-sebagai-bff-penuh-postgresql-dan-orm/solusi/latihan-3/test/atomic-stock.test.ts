// File: test/atomic-stock.test.ts
import { describe, expect, it } from 'vitest';
import { reserveStockAtomically } from '../src/atomic-stock';

describe('Latihan 3 — Pemotongan Stok Atomik', () => {
  it('memotong stok jika cukup dan menolak tanpa mengubah saldo jika kurang', () => {
    const inv = new Map([['nm-01', 5]]);
    expect(reserveStockAtomically(inv, 'nm-01', 2)).toBe(3);
    expect(() => reserveStockAtomically(inv, 'nm-01', 4)).toThrow(/Stok/);
    expect(inv.get('nm-01')).toBe(3);
  });
});
