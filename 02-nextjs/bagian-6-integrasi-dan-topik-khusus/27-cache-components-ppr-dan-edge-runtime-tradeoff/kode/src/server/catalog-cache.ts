// File: src/server/catalog-cache.ts
import { cacheLife, cacheTag } from 'next/cache';

export interface CachedCatalogHighlight {
  id: string;
  name: string;
  priceIdr: number;
}

export async function getCachedCatalogHighlights(): Promise<CachedCatalogHighlight[]> {
  'use cache';
  cacheLife('minutes');
  cacheTag('nusamarket-catalog');

  return [
    { id: 'nm-01', name: 'Kopi Arabika Gayo 250g', priceIdr: 85000 },
    { id: 'nm-02', name: 'Tenun Ikat Sikka', priceIdr: 420000 },
  ];
}
