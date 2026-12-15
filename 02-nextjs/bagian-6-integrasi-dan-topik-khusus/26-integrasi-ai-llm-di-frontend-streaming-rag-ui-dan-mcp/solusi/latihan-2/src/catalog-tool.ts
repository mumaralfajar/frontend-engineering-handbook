// File: src/catalog-tool.ts

export interface ToolProduct {
  id: string;
  name: string;
  priceIdr: number;
}

const ITEMS: ToolProduct[] = [
  { id: 'nm-01', name: 'Kopi Gayo', priceIdr: 85000 },
  { id: 'nm-02', name: 'Tenun Sikka', priceIdr: 420000 },
  { id: 'nm-03', name: 'Kopi Toraja', priceIdr: 95000 },
];

export function searchCatalogTool(query: string, maxResults = 2): ToolProduct[] {
  const q = query.trim().toLowerCase();
  return ITEMS.filter((item) => item.name.toLowerCase().includes(q)).slice(
    0,
    maxResults
  );
}
