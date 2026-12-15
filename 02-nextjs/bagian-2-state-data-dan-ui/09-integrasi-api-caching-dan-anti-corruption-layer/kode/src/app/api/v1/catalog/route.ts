// File: src/app/api/v1/catalog/route.ts
import { NextResponse } from 'next/server';
import { getCachedPublicCatalog } from '../../../../server/cached-catalog';
import { createProblemDetails } from '../../../../server/upstream-acl';

const ALLOWED_CATEGORIES = new Set(['semua', 'kopi', 'kriya', 'kuliner']);

export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const category = (searchParams.get('category') ?? 'semua').trim().toLowerCase();

  if (!ALLOWED_CATEGORIES.has(category)) {
    const problem = createProblemDetails({
      type: 'https://nusamarket.test/problems/invalid-category',
      title: 'Kategori katalog tidak valid',
      status: 400,
      detail: `Kategori '${category}' tidak dikenali. Gunakan semua, kopi, kriya, atau kuliner.`,
      instance: '/api/v1/catalog',
    });
    return new Response(JSON.stringify(problem), {
      status: 400,
      headers: { 'Content-Type': 'application/problem+json' },
    });
  }

  const allItems = await getCachedPublicCatalog();
  const filtered =
    category === 'semua' ? allItems : allItems.filter((item) => item.category === category);

  return NextResponse.json({ items: filtered });
}
