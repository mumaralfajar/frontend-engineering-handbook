// File: src/event-batcher.ts
export function createEventBatcher<T>(
  intervalMs: number,
  onFlush: (items: readonly T[]) => void,
) {
  let queue: T[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;

  function flush() {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (queue.length === 0) {
      return;
    }
    const items = queue;
    queue = [];
    onFlush(items);
  }

  return {
    enqueue(item: T) {
      queue.push(item);
      if (timer === null) {
        timer = setTimeout(flush, intervalMs);
      }
    },
    dispose() {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      queue = [];
    },
  };
}
