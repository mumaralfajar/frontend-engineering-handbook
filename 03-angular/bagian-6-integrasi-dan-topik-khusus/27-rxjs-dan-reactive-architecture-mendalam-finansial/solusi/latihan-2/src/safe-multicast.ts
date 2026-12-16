// File: src/safe-multicast.ts
export interface RefCountMulticast<T> {
  subscribe(listener: (value: T) => void): () => void;
  emit(value: T): void;
  isUpstreamConnected(): boolean;
}

export function createSafeMulticast<T>(
  onConnect: () => void,
  onDisconnect: () => void
): RefCountMulticast<T> {
  const listeners = new Set<(value: T) => void>();
  let hasLatest = false;
  let latestValue: T | undefined;

  return {
    subscribe(listener) {
      if (listeners.size === 0) onConnect();
      listeners.add(listener);
      if (hasLatest && latestValue !== undefined) listener(latestValue);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          hasLatest = false;
          latestValue = undefined;
          onDisconnect();
        }
      };
    },
    emit(value) {
      hasLatest = true;
      latestValue = value;
      for (const l of listeners) l(value);
    },
    isUpstreamConnected: () => listeners.size > 0,
  };
}
