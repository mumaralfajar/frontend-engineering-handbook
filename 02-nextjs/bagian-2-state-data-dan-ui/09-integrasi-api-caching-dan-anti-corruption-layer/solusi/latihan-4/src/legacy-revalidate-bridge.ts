// File: src/legacy-revalidate-bridge.ts
export type CacheLifeTarget =
  | { readonly profile: 'max' }
  | { readonly stale: number; readonly revalidate: number; readonly expire: number };

export function convertLegacyRevalidateToCacheLife(revalidate: number | false): CacheLifeTarget {
  if (revalidate === false) {
    return { profile: 'max' };
  }
  const safeSeconds = Math.max(1, Math.floor(revalidate));
  return {
    stale: Math.min(300, safeSeconds),
    revalidate: safeSeconds,
    expire: safeSeconds * 10,
  };
}
