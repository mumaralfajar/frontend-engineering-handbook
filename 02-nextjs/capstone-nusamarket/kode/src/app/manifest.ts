// File: src/app/manifest.ts
import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'NusaMarket Storefront',
    short_name: 'NusaMarket',
    description: 'Marketplace UMKM Nusantara — Milestone M4',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#0f766e',
    icons: [
      {
        src: '/images/hero-nusamarket.png',
        sizes: '192x192',
        type: 'image/png',
      },
    ],
  };
}
