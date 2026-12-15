// File: src/sw-bridge.ts
export interface LegacySwCleanupTarget {
  readonly cacheNames: readonly string[];
  readonly unregisterAll: () => Promise<number>;
  readonly deleteCache: (name: string) => Promise<boolean>;
}

export async function purgeLegacyServiceWorkerCaches(
  target: LegacySwCleanupTarget,
): Promise<{ readonly unregistered: number; readonly deletedCaches: readonly string[] }> {
  const unregistered = await target.unregisterAll();
  const deletedCaches: string[] = [];

  for (const name of target.cacheNames) {
    if (name.startsWith('legacy-') || name.includes('html-forever')) {
      const removed = await target.deleteCache(name);
      if (removed) {
        deletedCaches.push(name);
      }
    }
  }

  return { unregistered, deletedCaches };
}
