// File: src/app/api/v1/public-catalog/route.ts
import { NextResponse } from 'next/server';
import { resolveCdnCacheControl } from '@/lib/pwa-cache-policy';

export async function GET() {
  return NextResponse.json(
    {
      items: [
        { id: 'prod-01', name: 'Kopi Arabika Gayo 250g', priceIdr: 85000 },
        { id: 'prod-02', name: 'Tenun Ikat Sikka', priceIdr: 420000 },
      ],
    },
    {
      status: 200,
      headers: {
        'Cache-Control': resolveCdnCacheControl('/api/v1/public-catalog'),
      },
    }
  );
}
