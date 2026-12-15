// File: src/single-flight.ts
export function createSingleFlightRefresher<T>(refreshFn: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | null = null;

  return () => {
    if (!pending) {
      pending = refreshFn().finally(() => {
        pending = null;
      });
    }
    return pending;
  };
}
