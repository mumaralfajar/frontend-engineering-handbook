// File: src/lib/catalog-summary.ts
export interface CatalogProductSummary {
  readonly id: string;
  readonly name: string;
  readonly priceIdr: number;
}

export function getFeaturedCatalog(): readonly CatalogProductSummary[] {
  return [
    { id: 'NM-101', name: 'Kopi Arabika Gayo 250g', priceIdr: 85000 },
    { id: 'NM-102', name: 'Tenun Ikat Sikka Kurasi', priceIdr: 420000 },
  ];
}

export function formatIdr(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}
