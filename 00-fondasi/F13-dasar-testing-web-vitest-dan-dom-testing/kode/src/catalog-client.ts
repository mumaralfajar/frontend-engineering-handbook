// File: src/catalog-client.ts
export interface CatalogProduct {
  readonly id: string;
  readonly name: string;
  readonly priceIdr: number;
}

export class HttpStatusError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'HttpStatusError';
    this.status = status;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCatalogProduct(item: unknown): item is CatalogProduct {
  if (!isRecord(item)) return false;
  return (
    typeof item.id === 'string' &&
    item.id.trim().length > 0 &&
    typeof item.name === 'string' &&
    item.name.trim().length > 0 &&
    typeof item.priceIdr === 'number' &&
    Number.isSafeInteger(item.priceIdr) &&
    item.priceIdr >= 0
  );
}

export async function fetchCatalog(
  query: string,
  {
    signal,
    fetchImpl = fetch,
  }: { readonly signal?: AbortSignal; readonly fetchImpl?: typeof fetch } = {},
): Promise<readonly CatalogProduct[]> {
  const url = `https://api.nusamarket.test/products?q=${encodeURIComponent(query.trim())}`;
  const res = await fetchImpl(url, signal !== undefined ? { signal } : {});
  if (!res.ok) {
    throw new HttpStatusError(res.status, `Gagal memuat katalog: HTTP ${res.status}`);
  }

  const parsed: unknown = await res.json();
  if (!Array.isArray(parsed) || !parsed.every(isCatalogProduct)) {
    throw new TypeError('Kontrak respons katalog tidak valid.');
  }
  return parsed;
}
