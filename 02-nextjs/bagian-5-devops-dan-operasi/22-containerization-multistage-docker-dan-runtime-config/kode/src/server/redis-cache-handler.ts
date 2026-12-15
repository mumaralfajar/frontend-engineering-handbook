// File: src/server/redis-cache-handler.ts

export interface CacheEntry {
  value: unknown;
  tags: string[];
  lastModified: number;
}

export interface SharedCacheStore {
  get(key: string): CacheEntry | undefined;
  set(key: string, entry: CacheEntry): void;
  delete(key: string): void;
  entries(): IterableIterator<[string, CacheEntry]>;
}

export class InMemorySharedStore implements SharedCacheStore {
  private readonly map = new Map<string, CacheEntry>();

  get(key: string): CacheEntry | undefined {
    return this.map.get(key);
  }

  set(key: string, entry: CacheEntry): void {
    this.map.set(key, entry);
  }

  delete(key: string): void {
    this.map.delete(key);
  }

  entries(): IterableIterator<[string, CacheEntry]> {
    return this.map.entries();
  }
}

export class ReplicaCacheHandler {
  constructor(private readonly store: SharedCacheStore) {}

  async get(key: string): Promise<CacheEntry | null> {
    return this.store.get(key) ?? null;
  }

  async set(key: string, value: unknown, tags: string[] = []): Promise<void> {
    this.store.set(key, {
      value,
      tags: [...tags],
      lastModified: Date.now(),
    });
  }

  async revalidateTag(tag: string): Promise<number> {
    let invalidated = 0;
    for (const [key, entry] of this.store.entries()) {
      if (entry.tags.includes(tag)) {
        this.store.delete(key);
        invalidated += 1;
      }
    }
    return invalidated;
  }
}
