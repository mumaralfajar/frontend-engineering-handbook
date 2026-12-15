// File: test/dal-dto.test.ts
import { describe, expect, it } from 'vitest';
import { toPublicProductDto } from '../src/dal-dto.ts';

describe('Latihan 1 — Penyaringan DTO Publik di DAL', () => {
  it('menghapus supplierCostIdr agar tidak ikut terkirim ke RSC payload', () => {
    const dto = toPublicProductDto({
      id: 'NM-1',
      title: 'Kopi Gayo',
      priceIdr: 85000,
      supplierCostIdr: 50000,
    });
    expect(dto).toEqual({ id: 'NM-1', title: 'Kopi Gayo', priceIdr: 85000 });
    expect('supplierCostIdr' in dto).toBe(false);
  });
});
