// File: src/server/cached-catalog.ts
import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { mapVendorCatalogToPublic, type PublicCatalogItem } from './upstream-acl';

const MOCK_VENDOR_RESPONSE = [
  {
    product_id: 'NM-101',
    product_name: 'Kopi Arabika Gayo 250g',
    category_slug: 'kopi',
    unit_price_idr: 85000,
    supplier_cost_idr: 52000,
  },
  {
    product_id: 'NM-102',
    product_name: 'Tenun Ikat Sikka Kurasi',
    category_slug: 'kriya',
    unit_price_idr: 420000,
    supplier_cost_idr: 295000,
  },
] as const;

export async function getCachedPublicCatalog(): Promise<readonly PublicCatalogItem[]> {
  'use cache';
  cacheLife('minutes');
  cacheTag('nusamarket-catalog');

  return mapVendorCatalogToPublic(MOCK_VENDOR_RESPONSE);
}
