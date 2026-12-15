// File: src/server/ai-tools.ts

export interface CatalogSearchResult {
  id: string;
  name: string;
  priceIdr: number;
  origin: string;
}

const CATALOG_INDEX: CatalogSearchResult[] = [
  { id: 'nm-01', name: 'Kopi Arabika Gayo 250g', priceIdr: 85000, origin: 'Aceh' },
  { id: 'nm-02', name: 'Tenun Ikat Sikka', priceIdr: 420000, origin: 'NTT' },
  { id: 'nm-03', name: 'Madu Hutan Sumbawa 500ml', priceIdr: 135000, origin: 'NTB' },
];

export function searchCatalogTool(query: string, limit = 3): CatalogSearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return CATALOG_INDEX.slice(0, limit);
  return CATALOG_INDEX.filter(
    (item) =>
      item.name.toLowerCase().includes(q) || item.origin.toLowerCase().includes(q)
  ).slice(0, limit);
}

export function checkRateLimit(
  buckets: Map<string, number[]>,
  key: string,
  limit = 10,
  windowMs = 60_000,
  now = Date.now()
): { allowed: boolean; remaining: number } {
  const hits = (buckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
  if (hits.length >= limit) {
    buckets.set(key, hits);
    return { allowed: false, remaining: 0 };
  }
  hits.push(now);
  buckets.set(key, hits);
  return { allowed: true, remaining: limit - hits.length };
}

export function assertServerLlmKeyNotPublic(
  env: Record<string, string | undefined> = process.env
): void {
  const leaked = Object.keys(env).filter((k) =>
    /^NEXT_PUBLIC_.*(LLM|OPENAI|ANTHROPIC|GEMINI)_.*KEY/i.test(k)
  );
  if (leaked.length > 0) {
    throw new Error(`API key LLM tidak boleh memakai NEXT_PUBLIC_*: ${leaked.join(', ')}`);
  }
}
