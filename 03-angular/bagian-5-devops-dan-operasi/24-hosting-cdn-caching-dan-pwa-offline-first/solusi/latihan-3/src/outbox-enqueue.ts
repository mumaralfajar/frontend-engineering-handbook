// File: src/outbox-enqueue.ts
export interface DraftEntry {
  readonly idempotencyKey: string;
  readonly note: string;
}

export function enqueueOfflineDraft(
  queue: readonly DraftEntry[],
  item: DraftEntry
): readonly DraftEntry[] {
  if (/\b\d{16}\b/.test(item.note)) {
    throw new Error('BR-04: NIK 16 digit dilarang masuk storage offline.');
  }
  if (queue.some((q) => q.idempotencyKey === item.idempotencyKey)) {
    return queue;
  }
  return [...queue, item];
}
