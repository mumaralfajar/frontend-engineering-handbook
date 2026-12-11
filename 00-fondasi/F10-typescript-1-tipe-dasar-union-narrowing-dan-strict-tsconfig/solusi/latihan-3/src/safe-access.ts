// File: src/safe-access.ts
export interface FilterPatch {
  readonly query?: string;
  readonly category?: string;
}

export function getFirstSafe<T>(items: readonly T[], fallback: T): T {
  const first = items[0];
  return first !== undefined ? first : fallback;
}

export function pickByKey<T>(dict: Readonly<Record<string, T>>, key: string): T | undefined {
  if (!Object.hasOwn(dict, key)) return undefined;
  return dict[key];
}

export function buildFilterPatch(query?: string, category?: string): FilterPatch {
  const patch: { query?: string; category?: string } = {};
  if (query !== undefined && query.trim().length > 0) {
    patch.query = query.trim();
  }
  if (category !== undefined && category.trim().length > 0) {
    patch.category = category.trim();
  }
  return patch;
}
