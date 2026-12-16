// File: test/reconcile-stream.test.ts
import { describe, expect, it } from 'vitest';
import { mergeSnapshotAndDeltas } from '../src/reconcile-stream.js';

describe('Latihan 1 · Snapshot & Delta Reconciliation', () => {
  it('mendeduplikasi sequenceNo yang sudah ada dan mengurutkan hasil', () => {
    const merged = mergeSnapshotAndDeltas(
      [{ sequenceNo: 2, amountIdr: 20000 }],
      [
        { sequenceNo: 2, amountIdr: 99999 },
        { sequenceNo: 1, amountIdr: 10000 },
        { sequenceNo: 3, amountIdr: 30000 },
      ]
    );
    expect(merged).toEqual([
      { sequenceNo: 1, amountIdr: 10000 },
      { sequenceNo: 2, amountIdr: 20000 },
      { sequenceNo: 3, amountIdr: 30000 },
    ]);
  });
});
