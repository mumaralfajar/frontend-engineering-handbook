// File: src/pwa/offline-checkin-queue.ts
export interface QueuedCheckinItem {
  readonly id: string;
  readonly tenantSlug: string;
  readonly bookingId: string;
  readonly idempotencyKey: string;
  readonly queuedAt: string;
  readonly status: 'pending' | 'synced' | 'failed';
}

const DB_NAME = 'antrerapi-offline-db';
const STORE_NAME = 'checkin_queue';

export class OfflineCheckinQueue {
  private memoryFallback: QueuedCheckinItem[] = [];

  private async withStore<T>(
    mode: IDBTransactionMode,
    fn: (store: IDBObjectStore) => Promise<T>,
    fallbackFn: () => T,
  ): Promise<T> {
    if (typeof indexedDB === 'undefined') {
      return fallbackFn();
    }

    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE_NAME)) {
          req.result.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });

    try {
      const tx = db.transaction(STORE_NAME, mode);
      const store = tx.objectStore(STORE_NAME);
      return await fn(store);
    } finally {
      db.close();
    }
  }

  async enqueue(item: Omit<QueuedCheckinItem, 'status'>): Promise<QueuedCheckinItem> {
    const entry: QueuedCheckinItem = { ...item, status: 'pending' };
    return this.withStore(
      'readwrite',
      (store) =>
        new Promise<QueuedCheckinItem>((resolve, reject) => {
          const req = store.put(entry);
          req.onsuccess = () => resolve(entry);
          req.onerror = () => reject(req.error);
        }),
      () => {
        this.memoryFallback = [...this.memoryFallback.filter((x) => x.id !== entry.id), entry];
        return entry;
      },
    );
  }

  async listAll(): Promise<readonly QueuedCheckinItem[]> {
    return this.withStore(
      'readonly',
      (store) =>
        new Promise<readonly QueuedCheckinItem[]>((resolve, reject) => {
          const req = store.getAll();
          req.onsuccess = () => resolve((req.result as QueuedCheckinItem[]) ?? []);
          req.onerror = () => reject(req.error);
        }),
      () => [...this.memoryFallback],
    );
  }

  async flushPending(baseUrl = ''): Promise<{ syncedCount: number; failedCount: number }> {
    const items = await this.listAll();
    let syncedCount = 0;
    let failedCount = 0;

    for (const item of items) {
      if (item.status !== 'pending') continue;
      try {
        const res = await fetch(
          `${baseUrl}/api/v1/tenants/${item.tenantSlug}/bookings/${item.bookingId}/check-in`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Idempotency-Key': item.idempotencyKey,
            },
            body: JSON.stringify({ queuedAt: item.queuedAt }),
          },
        );
        if (res.ok) {
          syncedCount += 1;
          await this.updateStatus(item.id, 'synced');
        } else {
          failedCount += 1;
          if (res.status < 500) {
            await this.updateStatus(item.id, 'failed');
          }
        }
      } catch {
        failedCount += 1;
      }
    }

    return { syncedCount, failedCount };
  }

  private async updateStatus(id: string, status: QueuedCheckinItem['status']): Promise<void> {
    await this.withStore(
      'readwrite',
      (store) =>
        new Promise<void>((resolve, reject) => {
          const getReq = store.get(id);
          getReq.onsuccess = () => {
            const current = getReq.result as QueuedCheckinItem | undefined;
            if (!current) {
              resolve();
              return;
            }
            const putReq = store.put({ ...current, status });
            putReq.onsuccess = () => resolve();
            putReq.onerror = () => reject(putReq.error);
          };
          getReq.onerror = () => reject(getReq.error);
        }),
      () => {
        this.memoryFallback = this.memoryFallback.map((x) => (x.id === id ? { ...x, status } : x));
      },
    );
  }
}
