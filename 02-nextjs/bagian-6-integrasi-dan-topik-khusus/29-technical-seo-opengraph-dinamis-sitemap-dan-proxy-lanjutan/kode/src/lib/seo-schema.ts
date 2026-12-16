// File: src/lib/seo-schema.ts

export interface SeoProduct {
  slug: string;
  name: string;
  description: string;
  priceIdr: number;
}

export const SEO_PRODUCTS: SeoProduct[] = [
  {
    slug: 'kopi-gayo',
    name: 'Kopi Arabika Gayo 250g',
    description: 'Biji kopi spesialti dataran tinggi Aceh.',
    priceIdr: 85000,
  },
  {
    slug: 'tenun-sikka',
    name: 'Tenun Ikat Sikka',
    description: 'Kain tenun pewarna alam pengrajin NTT.',
    priceIdr: 420000,
  },
];

export function buildProductJsonLd(product: SeoProduct) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    offers: {
      '@type': 'Offer',
      priceCurrency: 'IDR',
      price: product.priceIdr,
      availability: 'https://schema.org/InStock',
    },
  };
}

export function serializeSafeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e');
}

export function resolveCanonicalRedirect(pathname: string): string | null {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.replace(/\/+$/, '') || '/';
  }
  return null;
}

export function assignAbBucketHeader(visitorId: string): 'A' | 'B' {
  let sum = 0;
  for (let i = 0; i < visitorId.length; i += 1) {
    sum += visitorId.charCodeAt(i);
  }
  return sum % 2 === 0 ? 'A' : 'B';
}
