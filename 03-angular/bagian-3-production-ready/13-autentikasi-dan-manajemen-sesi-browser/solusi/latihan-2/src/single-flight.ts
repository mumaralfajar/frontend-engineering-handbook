// File: src/single-flight.ts
export function createSingleFlightRunner<T>(fn: () => Promise<T>) {
  let inflight: Promise<T> | null = null;
  return async (): Promise<T> => {
    if (!inflight) {
      inflight = fn().finally(() => {
        inflight = null;
      });
    }
    return inflight;
  };
}
