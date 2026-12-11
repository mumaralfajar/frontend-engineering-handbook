// File: src/collection-helpers.ts
export type NumericKeys<T extends object> = {
  [K in keyof T]: T[K] extends number ? K : never;
}[keyof T];

export function groupByKey<T extends object, K extends keyof T>(
  items: readonly T[],
  key: K,
): Map<T[K], T[]> {
  const groups = new Map<T[K], T[]>();
  for (const item of items) {
    const groupKey = item[key];
    const bucket = groups.get(groupKey);
    if (bucket !== undefined) {
      bucket.push(item);
    } else {
      groups.set(groupKey, [item]);
    }
  }
  return groups;
}

export function sortByNumericKey<T extends object, K extends NumericKeys<T>>(
  items: readonly T[],
  key: K,
  direction: 'asc' | 'desc' = 'asc',
): T[] {
  const sign = direction === 'asc' ? 1 : -1;
  return items.toSorted((a, b) => (Number(a[key]) - Number(b[key])) * sign);
}
