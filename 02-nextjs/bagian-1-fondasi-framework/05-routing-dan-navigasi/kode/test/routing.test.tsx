// File: test/routing.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import ArticleDetailPage from '../src/app/(editorial)/articles/[slug]/page';
import ProductDetailPage from '../src/app/products/[slug]/page';
import { buildCanonicalUrl } from '../src/lib/route-utils';

afterEach(() => {
  cleanup();
});

describe('Modul 05 Next.js — App Router Dynamic Segments & Canonical URL', () => {
  it('menghapus parameter utm_* dan sort sementara untuk canonical URL BR-05', () => {
    const url = buildCanonicalUrl('https://nusamarket.test', '/products', {
      category: 'kopi',
      utm_source: 'instagram',
      sort: 'price-asc',
    });
    expect(url).toBe('https://nusamarket.test/products?category=kopi');
  });

  it('me-render halaman produk dan editorial dari async params Next.js 16', async () => {
    const productJsx = await ProductDetailPage({ params: Promise.resolve({ slug: 'kopi-gayo' }) });
    render(productJsx);
    expect(screen.getByTestId('product-title').textContent).toBe('Kopi Arabika Gayo 250g');

    cleanup();
    const articleJsx = await ArticleDetailPage({ params: Promise.resolve({ slug: 'panduan-seduh' }) });
    render(articleJsx);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Panduan Seduh');
  });
});
