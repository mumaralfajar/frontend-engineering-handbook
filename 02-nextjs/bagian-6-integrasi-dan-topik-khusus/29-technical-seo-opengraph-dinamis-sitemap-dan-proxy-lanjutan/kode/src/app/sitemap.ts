// File: src/app/sitemap.ts
import type { MetadataRoute } from 'next';
import { SEO_PRODUCTS } from '@/lib/seo-schema';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date('2026-08-17T00:00:00.000Z');
  return [
    {
      url: 'https://nusamarket.test',
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1,
    },
    ...SEO_PRODUCTS.map((p) => ({
      url: `https://nusamarket.test/products/${p.slug}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  ];
}
