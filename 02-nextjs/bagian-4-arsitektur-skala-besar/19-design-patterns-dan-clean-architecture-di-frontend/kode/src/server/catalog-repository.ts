// File: src/server/catalog-repository.ts
import 'server-only';
import type { CatalogPricePort } from '../domain/checkout-usecase';

const SERVER_CATALOG: Record<string, { priceIdr: number; supplierCostIdr: number }> = {
  'NM-101': { priceIdr: 85000, supplierCostIdr: 52000 },
  'NM-102': { priceIdr: 420000, supplierCostIdr: 295000 },
};

export const serverCatalogRepository: CatalogPricePort = {
  async findUnitPriceIdr(productId: string): Promise<number | null> {
    return SERVER_CATALOG[productId]?.priceIdr ?? null;
  },
};
