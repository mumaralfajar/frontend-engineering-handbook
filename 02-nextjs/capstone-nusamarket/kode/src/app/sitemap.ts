// File: src/app/sitemap.ts
import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date('2026-08-17T00:00:00.000Z');
  return [
    { url: 'https://nusamarket.test/id', lastModified, changeFrequency: 'daily', priority: 1 },
    { url: 'https://nusamarket.test/en', lastModified, changeFrequency: 'daily', priority: 0.9 },
    { url: 'https://nusamarket.test/products', lastModified, changeFrequency: 'daily', priority: 0.8 },
  ];
}
