// File: src/server/product-dal.ts
import 'server-only';
import { cache } from 'react';

interface RawProductRow {
  readonly id: string;
  readonly name: string;
  readonly retailPriceIdr: number;
  readonly supplierCostIdr: number;
}

export interface PublicProductDto {
  readonly id: string;
  readonly name: string;
  readonly retailPriceIdr: number;
}

let dbQueryCounter = 0;

const RAW_ROWS: readonly RawProductRow[] = [
  { id: 'NM-101', name: 'Kopi Arabika Gayo 250g', retailPriceIdr: 85000, supplierCostIdr: 52000 },
  { id: 'NM-102', name: 'Tenun Ikat Sikka', retailPriceIdr: 420000, supplierCostIdr: 290000 },
];

export function resetDalQueryCount(): void {
  dbQueryCounter = 0;
}

export function getDalQueryCount(): number {
  return dbQueryCounter;
}

export const getPublicCatalogCached = cache(async (): Promise<readonly PublicProductDto[]> => {
  dbQueryCounter += 1;
  return RAW_ROWS.map(({ id, name, retailPriceIdr }) => ({
    id,
    name,
    retailPriceIdr,
  }));
});
