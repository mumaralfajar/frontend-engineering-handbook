// File: src/singleton-pool.ts

const g = globalThis as typeof globalThis & { __testPool?: unknown };

export function getSingletonPool<T>(factory: () => T): T {
  if (!g.__testPool) {
    g.__testPool = factory();
  }
  return g.__testPool as T;
}
