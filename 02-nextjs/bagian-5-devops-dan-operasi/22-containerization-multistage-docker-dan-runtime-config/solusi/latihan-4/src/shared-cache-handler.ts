// File: src/shared-cache-handler.ts

export interface SharedEntry<T = unknown> {
  value: T;
  tags: string[];
}

export class SharedCacheHandler {
  private readonly store = new Map<string, SharedEntry>();

  async get<T>(key: string): Promise<SharedEntry<T> | null> {
    return (this.store.get(key) as SharedEntry<T> | undefined) ?? null;
  }

  async set<T>(key: string, value: T, tags: string[] = []): Promise<void> {
    this.store.set(key, { value, tags: [...tags] });
  }

  async revalidateTag(tag: string): Promise<number> {
    let count = 0;
    for (const [key, entry] of this.store.entries()) {
      if (entry.tags.includes(tag)) {
        this.store.delete(key);
        count += 1;
      }
    }
    return count;
  }
}
