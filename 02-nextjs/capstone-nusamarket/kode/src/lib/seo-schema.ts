// File: src/lib/seo-schema.ts

export interface ProductSchemaInput {
  name: string;
  description: string;
  priceIdr: number;
  slug: string;
}

export function buildProductJsonLd(product: ProductSchemaInput) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    url: `https://nusamarket.test/products/${product.slug}`,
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
