// File: src/request-memo.ts
export function createPerRequestMemo<K, V>(loader: (key: K) => Promise<V>): (key: K) => Promise<V> {
  const store = new Map<K, Promise<V>>();
  return (key: K) => {
    const existing = store.get(key);
    if (existing) return existing;
    const promise = loader(key);
    store.set(key, promise);
    return promise;
  };
}
