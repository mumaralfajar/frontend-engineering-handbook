// File: test/cache-acl-bff.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { refreshCatalogImmediatelyAction } from '../src/app/actions';
import { GET } from '../src/app/api/v1/catalog/route';
import { QueryCatalogIsland } from '../src/components/query-catalog-island';
import { getCachedPublicCatalog } from '../src/server/cached-catalog';
import { mapVendorCatalogToPublic } from '../src/server/upstream-acl';
import { cacheEvents } from './next-cache-mock';

beforeEach(() => {
  cacheEvents.length = 0;
});

afterEach(() => {
  cleanup();
});

describe('Modul 09 Next.js — Cache Components, ACL & RFC 9457 BFF', () => {
  it('menerjemahkan DTO vendor lewat ACL Zod 4 dan memangkas supplier_cost_idr (BR-04)', () => {
    const mapped = mapVendorCatalogToPublic([
      {
        product_id: 'NM-101',
        product_name: 'Kopi Arabika Gayo 250g',
        category_slug: 'kopi',
        unit_price_idr: 85000,
        supplier_cost_idr: 52000,
      },
    ]);

    expect(mapped[0]).toEqual({
      id: 'NM-101',
      name: 'Kopi Arabika Gayo 250g',
      category: 'kopi',
      priceIdr: 85000,
    });
    expect('supplier_cost_idr' in (mapped[0] as unknown as Record<string, unknown>)).toBe(false);
  });

  it('mendaftarkan cacheTag dan memanggil updateTag pada Server Action', async () => {
    const items = await getCachedPublicCatalog();
    expect(items.length).toBe(2);
    expect(cacheEvents).toContain('tag:nusamarket-catalog');

    await refreshCatalogImmediatelyAction();
    expect(cacheEvents).toContain('update:nusamarket-catalog');
  });

  it('mengembalikan RFC 9457 application/problem+json pada parameter kategori tidak valid', async () => {
    const res = await GET(new Request('https://nusamarket.test/api/v1/catalog?category=invalid'));
    expect(res.status).toBe(400);
    expect(res.headers.get('Content-Type')).toBe('application/problem+json');
    const body = (await res.json()) as { status: number; title: string };
    expect(body.status).toBe(400);
    expect(body.title).toContain('tidak valid');
  });

  it('me-render QueryCatalogIsland memakai initialData dari Server Component tanpa waterfall', async () => {
    const items = await getCachedPublicCatalog();
    render(<QueryCatalogIsland initialData={items} />);
    expect(screen.getByTestId('acl-catalog-list').textContent).toContain('Kopi Arabika Gayo');
  });
});
