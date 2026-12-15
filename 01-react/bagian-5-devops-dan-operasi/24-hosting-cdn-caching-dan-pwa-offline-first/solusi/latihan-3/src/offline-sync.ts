// File: src/offline-sync.ts
export interface PendingCheckin {
  readonly bookingId: string;
  readonly idempotencyKey: string;
}

export async function replayOfflineQueue(
  queue: readonly PendingCheckin[],
  sendCheckin: (item: PendingCheckin) => Promise<boolean>,
): Promise<{ readonly synced: readonly string[]; readonly remaining: readonly PendingCheckin[] }> {
  const synced: string[] = [];
  const remaining: PendingCheckin[] = [];

  for (const item of queue) {
    const ok = await sendCheckin(item);
    if (ok) {
      synced.push(item.bookingId);
    } else {
      remaining.push(item);
    }
  }

  return { synced, remaining };
}
