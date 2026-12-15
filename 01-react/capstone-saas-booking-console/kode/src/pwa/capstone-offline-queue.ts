// File: src/pwa/capstone-offline-queue.ts
import { postCheckinBooking } from '../api/capstone-api.ts';

type TenantSlug = Parameters<typeof postCheckinBooking>[0]['tenantSlug'];

export interface CapstoneQueuedCheckin {
  readonly id: string;
  readonly tenantSlug: TenantSlug;
  readonly bookingId: string;
  readonly idempotencyKey: string;
  readonly queuedAt: string;
  readonly status: 'pending' | 'synced' | 'failed';
}

const DB_NAME = 'antrerapi-capstone-offline-db';
const STORE_NAME = 'checkin_queue';

export class CapstoneOfflineCheckinQueue {
  private memoryFallback: CapstoneQueuedCheckin[] = [];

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
      return await fn(tx.objectStore(STORE_NAME));
    } finally {
      db.close();
    }
  }

  async enqueue(item: Omit<CapstoneQueuedCheckin, 'status'>): Promise<CapstoneQueuedCheckin> {
    const entry: CapstoneQueuedCheckin = { ...item, status: 'pending' };
    return this.withStore(
      'readwrite',
      (store) =>
        new Promise<CapstoneQueuedCheckin>((resolve, reject) => {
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

  async listAll(): Promise<readonly CapstoneQueuedCheckin[]> {
    return this.withStore(
      'readonly',
      (store) =>
        new Promise<readonly CapstoneQueuedCheckin[]>((resolve, reject) => {
          const req = store.getAll();
          req.onsuccess = () => resolve((req.result as CapstoneQueuedCheckin[]) ?? []);
          req.onerror = () => reject(req.error);
        }),
      () => [...this.memoryFallback],
    );
  }

  async flushPending(): Promise<{ syncedCount: number; failedCount: number }> {
    const items = await this.listAll();
    let syncedCount = 0;
    let failedCount = 0;

    for (const item of items) {
      if (item.status !== 'pending') continue;
      const result = await postCheckinBooking({
        tenantSlug: item.tenantSlug,
        bookingId: item.bookingId,
        idempotencyKey: item.idempotencyKey,
      });

      if (result.ok) {
        syncedCount += 1;
        await this.updateStatus(item.id, 'synced');
      } else {
        failedCount += 1;
        await this.updateStatus(item.id, 'failed');
      }
    }

    return { syncedCount, failedCount };
  }

  private async updateStatus(id: string, status: CapstoneQueuedCheckin['status']): Promise<void> {
    await this.withStore(
      'readwrite',
      (store) =>
        new Promise<void>((resolve, reject) => {
          const getReq = store.get(id);
          getReq.onsuccess = () => {
            const current = getReq.result as CapstoneQueuedCheckin | undefined;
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
