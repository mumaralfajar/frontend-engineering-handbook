// File: src/state-placement.ts
export type StateOwner = 'url' | 'server' | 'client-store' | 'local';

export function classifyStateOwner(kind: 'filter' | 'catalog_price' | 'checkout_step' | 'tooltip_open'): StateOwner {
  switch (kind) {
    case 'filter':
      return 'url';
    case 'catalog_price':
      return 'server';
    case 'checkout_step':
      return 'client-store';
    case 'tooltip_open':
      return 'local';
  }
}

export function sanitizeCatalogParams(raw: { category?: string; page?: string }): {
  category: string;
  page: number;
} {
  const category = raw.category?.trim().toLowerCase() || 'semua';
  const parsedPage = Number.parseInt(raw.page ?? '1', 10);
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  return { category, page };
}
