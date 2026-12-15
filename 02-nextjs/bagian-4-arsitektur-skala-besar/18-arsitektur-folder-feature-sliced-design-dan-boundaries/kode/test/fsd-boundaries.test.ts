// File: test/fsd-boundaries.test.ts
import { describe, expect, it } from 'vitest';
import { filterProductsByCategory } from '../src/features/catalog-filter';
import { listPublicProductsFromDal } from '../src/server/dal/catalog-dal';
import { checkBoundaryViolation } from '../src/shared/boundary-rules';

describe('Modul 18 Next.js — FSD & App Router Boundaries', () => {
  it('menghubungkan DAL server-only dan feature filter tanpa membocorkan supplierCostIdr', async () => {
    const items = await listPublicProductsFromDal();
    const kopi = filterProductsByCategory(items, 'kopi');
    expect(kopi.length).toBe(1);
    expect('supplierCostIdr' in (kopi[0] as unknown as Record<string, unknown>)).toBe(false);
  });

  it('mendeteksi pelanggaran import entities -> features dan client -> server/dal', () => {
    expect(
      checkBoundaryViolation(
        'src/entities/product/model.ts',
        "import { x } from '../../features/catalog-filter';",
      ).length,
    ).toBe(1);

    expect(
      checkBoundaryViolation(
        'src/features/catalog-filter/ui.tsx',
        "'use client';\nimport { x } from '../../server/dal/catalog-dal';",
      ).length,
    ).toBe(1);
  });
});
