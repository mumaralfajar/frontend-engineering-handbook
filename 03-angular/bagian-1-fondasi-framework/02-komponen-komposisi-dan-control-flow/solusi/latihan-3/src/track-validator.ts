// File: src/track-validator.ts

export function assertUniqueTrackKeys<T>(
  items: T[],
  keyFn: (item: T) => string
): void {
  const seen = new Set<string>();
  for (const item of items) {
    const key = keyFn(item);
    if (seen.has(key)) {
      throw new Error(`Duplikasi kunci track ditemukan: ${key}`);
    }
    seen.add(key);
  }
}
