// File: src/app/robots.ts
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/id', '/en', '/products'],
        disallow: ['/checkout', '/account', '/api/'],
      },
    ],
    sitemap: 'https://nusamarket.test/sitemap.xml',
  };
}
