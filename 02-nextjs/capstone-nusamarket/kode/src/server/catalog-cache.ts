// File: src/server/catalog-cache.ts
import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { listPublicProducts, type PublicCatalogProduct } from './catalog-dal';

export async function getCachedCatalogShell(): Promise<readonly PublicCatalogProduct[]> {
  'use cache';
  cacheLife('minutes');
  cacheTag('nusamarket-catalog');

  return listPublicProducts();
}
