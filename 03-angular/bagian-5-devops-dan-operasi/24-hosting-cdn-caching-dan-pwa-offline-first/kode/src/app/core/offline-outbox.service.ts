// File: src/app/core/offline-outbox.service.ts
import { Injectable, signal } from '@angular/core';

export interface OfflineDraftItem {
  readonly idempotencyKey: string;
  readonly cif: string;
  readonly amountIdr: number;
  readonly note: string;
}

@Injectable({ providedIn: 'root' })
export class OfflineOutboxService {
  private readonly queueSignal = signal<readonly OfflineDraftItem[]>([]);
  readonly queue = this.queueSignal.asReadonly();

  enqueue(draft: OfflineDraftItem): boolean {
    if (!Number.isInteger(draft.amountIdr) || draft.amountIdr <= 0) {
      throw new Error('BR-02: Nominal draf offline wajib integer positif.');
    }
    if (/\b\d{16}\b/.test(draft.note) || /\b\d{16}\b/.test(draft.cif)) {
      throw new Error(
        'BR-04: Dilarang menyimpan NIK 16 digit plaintext di outbox offline.'
      );
    }
    if (
      this.queueSignal().some((q) => q.idempotencyKey === draft.idempotencyKey)
    ) {
      return false;
    }
    this.queueSignal.update((list) => [...list, draft]);
    return true;
  }

  async flushWhenOnline(
    sender: (item: OfflineDraftItem) => Promise<void>
  ): Promise<number> {
    const pending = [...this.queueSignal()];
    let sent = 0;
    for (const item of pending) {
      await sender(item);
      this.queueSignal.update((list) =>
        list.filter((q) => q.idempotencyKey !== item.idempotencyKey)
      );
      sent += 1;
    }
    return sent;
  }
}
