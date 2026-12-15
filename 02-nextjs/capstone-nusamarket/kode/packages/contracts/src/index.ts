// File: packages/contracts/src/index.ts

export interface CatalogItemContract {
  id: string;
  slug: string;
  name: string;
  category: 'kopi' | 'kriyas' | 'rempah';
  priceIdr: number;
  inStock: boolean;
}

export interface HealthStatusContract {
  status: 'ok';
  service: string;
  milestone: 'M4';
}
