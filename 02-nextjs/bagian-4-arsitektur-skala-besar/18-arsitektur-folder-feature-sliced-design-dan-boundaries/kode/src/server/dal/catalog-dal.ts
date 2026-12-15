// File: src/server/dal/catalog-dal.ts
import 'server-only';
import type { ProductEntity } from '../../entities/product';

interface InternalProductRow extends ProductEntity {
  readonly supplierCostIdr: number;
}

const ROWS: readonly InternalProductRow[] = [
  { id: 'NM-101', name: 'Kopi Arabika Gayo 250g', category: 'kopi', priceIdr: 85000, supplierCostIdr: 52000 },
  { id: 'NM-102', name: 'Tenun Ikat Sikka Kurasi', category: 'kriya', priceIdr: 420000, supplierCostIdr: 295000 },
];

export async function listPublicProductsFromDal(): Promise<readonly ProductEntity[]> {
  return ROWS.map(({ id, name, category, priceIdr }) => ({
    id,
    name,
    category,
    priceIdr,
  }));
}
