// File: src/catalog-fetcher.ts
export async function fetchCatalogCount(): Promise<number> {
  const res = await fetch('https://nusamarket.test/api/v1/catalog');
  if (!res.ok) {
    throw new Error(`HTTP_${res.status}`);
  }
  const data = (await res.json()) as { count: number };
  return data.count;
}
