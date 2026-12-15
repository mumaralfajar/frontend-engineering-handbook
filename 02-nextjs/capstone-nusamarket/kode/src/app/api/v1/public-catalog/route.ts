// File: src/app/api/v1/public-catalog/route.ts
import { NextResponse } from 'next/server';
import type { CatalogItemContract } from '@nusamarket/contracts';
import { resolveCdnCacheControl } from '../../../../lib/pwa-cache-policy';

const PUBLIC_ITEMS: CatalogItemContract[] = [
  {
    id: 'nm-01',
    slug: 'kopi-gayo-250g',
    name: 'Kopi Arabika Gayo 250g',
    category: 'kopi',
    priceIdr: 85000,
    inStock: true,
  },
  {
    id: 'nm-02',
    slug: 'tenun-ikat-sikka',
    name: 'Tenun Ikat Sikka',
    category: 'kriyas',
    priceIdr: 420000,
    inStock: true,
  },
];

export async function GET() {
  return NextResponse.json(
    { items: PUBLIC_ITEMS },
    {
      status: 200,
      headers: {
        'Cache-Control': resolveCdnCacheControl('/api/v1/public-catalog'),
      },
    }
  );
}
