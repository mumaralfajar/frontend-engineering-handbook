// File: test/queue-summary.test.ts
import { describe, expect, it } from 'vitest';
import { computeQueueSummary } from '../src/queue-summary.js';

describe('Latihan 3 · QueueSummary Derived State', () => {
  it('menghitung total nominal pending dalam integer Rupiah dan menolak float', () => {
    const summary = computeQueueSummary([
      { id: '1', status: 'pending', amountIdr: 1500000 },
      { id: '2', status: 'pending', amountIdr: 2500000 },
      { id: '3', status: 'approved', amountIdr: 9000000 },
    ]);
    expect(summary).toEqual({
      pendingCount: 2,
      approvedCount: 1,
      pendingTotalIdr: 4000000,
    });
    expect(() =>
      computeQueueSummary([{ id: 'bad', status: 'pending', amountIdr: 100.5 }])
    ).toThrow(/BR-02/);
  });
});
