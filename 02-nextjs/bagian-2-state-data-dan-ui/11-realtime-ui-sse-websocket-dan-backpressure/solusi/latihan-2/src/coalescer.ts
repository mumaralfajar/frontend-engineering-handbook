// File: src/coalescer.ts
export function coalesceLatestById<T extends { readonly id: string }>(
  ticks: readonly T[],
  maxItems: number,
): readonly T[] {
  const map = new Map<string, T>();
  for (const t of ticks) {
    if (map.has(t.id)) {
      map.delete(t.id);
    } else if (map.size >= maxItems) {
      const oldest = map.keys().next().value;
      if (oldest !== undefined) map.delete(oldest);
    }
    map.set(t.id, t);
  }
  return Array.from(map.values());
}
