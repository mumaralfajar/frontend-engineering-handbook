// File: src/app/libs/outbox/data-access/offline-outbox.service.ts
import { Injectable, signal } from '@angular/core';
import {
  containsSensitivePii,
  createIdempotencyKey,
} from '../../shared/util/fincore-rules.util';

export interface OutboxDraft {
  readonly idempotencyKey: string;
  readonly cifId: string;
  readonly payloadSummary: string;
}

@Injectable({ providedIn: 'root' })
export class OfflineOutboxService {
  readonly queue = signal<readonly OutboxDraft[]>([]);

  enqueue(cifId: string, payloadSummary: string): OutboxDraft {
    if (containsSensitivePii(payloadSummary)) {
      throw new Error(
        'BR-04: Payload outbox tidak boleh mengandung NIK 16 digit atau PII mentah.'
      );
    }

    const existing = this.queue().find(
      (item) => item.cifId === cifId && item.payloadSummary === payloadSummary
    );
    if (existing) {
      return existing;
    }

    const draft: OutboxDraft = {
      idempotencyKey: createIdempotencyKey('outbox'),
      cifId,
      payloadSummary,
    };
    this.queue.update((items) => [...items, draft]);
    return draft;
  }

  async flush(sendFn: (draft: OutboxDraft) => Promise<void>): Promise<number> {
    const snapshot = [...this.queue()];
    let sentCount = 0;

    for (const draft of snapshot) {
      await sendFn(draft);
      this.queue.update((items) =>
        items.filter((item) => item.idempotencyKey !== draft.idempotencyKey)
      );
      sentCount++;
    }

    return sentCount;
  }
}
