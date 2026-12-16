// File: src/queue-summary.ts
export interface QueueTransferItem {
  readonly id: string;
  readonly status: 'pending' | 'approved' | 'rejected';
  readonly amountIdr: number;
}

export interface QueueSummary {
  readonly pendingCount: number;
  readonly approvedCount: number;
  readonly pendingTotalIdr: number;
}

export function computeQueueSummary(
  items: readonly QueueTransferItem[]
): QueueSummary {
  let pendingCount = 0;
  let approvedCount = 0;
  let pendingTotalIdr = 0;

  for (const item of items) {
    if (!Number.isInteger(item.amountIdr) || item.amountIdr < 0) {
      throw new Error(`Nominal non-integer tidak valid (BR-02): ${item.id}`);
    }
    if (item.status === 'pending') {
      pendingCount += 1;
      pendingTotalIdr += item.amountIdr;
    } else if (item.status === 'approved') {
      approvedCount += 1;
    }
  }

  return { pendingCount, approvedCount, pendingTotalIdr };
}
