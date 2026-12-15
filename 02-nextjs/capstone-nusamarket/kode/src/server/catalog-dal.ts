// File: src/server/catalog-dal.ts
import 'server-only';
import { cache } from 'react';

interface InternalCatalogProduct {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly category: 'kopi' | 'kriya' | 'kuliner';
  readonly priceIdr: number;
  readonly supplierCostIdr: number;
}

export interface PublicCatalogProduct {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly category: 'kopi' | 'kriya' | 'kuliner';
  readonly priceIdr: number;
}

export interface EditorialArticle {
  readonly slug: string;
  readonly title: string;
  readonly excerpt: string;
  readonly body: string;
}

const PRODUCTS: readonly InternalCatalogProduct[] = [
  {
    id: 'NM-101',
    slug: 'kopi-arabika-gayo',
    name: 'Kopi Arabika Gayo 250g',
    category: 'kopi',
    priceIdr: 85000,
    supplierCostIdr: 52000,
  },
  {
    id: 'NM-102',
    slug: 'tenun-ikat-sikka',
    name: 'Tenun Ikat Sikka Kurasi',
    category: 'kriya',
    priceIdr: 420000,
    supplierCostIdr: 295000,
  },
  {
    id: 'NM-103',
    slug: 'sambal-roa-manado',
    name: 'Sambal Roa Manado 200g',
    category: 'kuliner',
    priceIdr: 65000,
    supplierCostIdr: 38000,
  },
];

const ARTICLES: readonly EditorialArticle[] = [
  {
    slug: 'jejak-kopi-gayo',
    title: 'Jejak Kopi Arabika Dataran Tinggi Gayo',
    excerpt: 'Mengenal proses pascapanen semi-washed khas Aceh Tengah.',
    body: 'Petani Gayo memetik buah ceri merah secara selektif pada ketinggian 1.400 mdpl.',
  },
];

export function formatIdrInteger(amount: number): string {
  if (!Number.isInteger(amount)) {
    throw new RangeError('Nominal IDR harus bilangan bulat (BR-02).');
  }
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export const listPublicProducts = cache(
  async (filters?: { category?: string | undefined; q?: string | undefined }): Promise<readonly PublicCatalogProduct[]> => {
    const category = filters?.category?.trim().toLowerCase();
    const q = filters?.q?.trim().toLowerCase();

    return PRODUCTS.filter((item) => {
      if (category && category !== 'semua' && item.category !== category) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    }).map(({ id, slug, name, category: cat, priceIdr }) => ({
      id,
      slug,
      name,
      category: cat,
      priceIdr,
    }));
  },
);

export const getServerProductPriceById = cache(async (productId: string): Promise<number | null> => {
  const found = PRODUCTS.find((p) => p.id === productId);
  return found ? found.priceIdr : null;
});

export const getArticleBySlug = cache(async (slug: string): Promise<EditorialArticle | null> => {
  return ARTICLES.find((a) => a.slug === slug) ?? null;
});
