// File: src/reconcile-stream.ts
export interface SeqMutation {
  readonly sequenceNo: number;
  readonly amountIdr: number;
}

export function mergeSnapshotAndDeltas(
  snapshot: readonly SeqMutation[],
  deltas: readonly SeqMutation[]
): SeqMutation[] {
  const bySeq = new Map<number, SeqMutation>();
  for (const item of snapshot) {
    bySeq.set(item.sequenceNo, item);
  }
  for (const delta of deltas) {
    if (!bySeq.has(delta.sequenceNo)) {
      bySeq.set(delta.sequenceNo, delta);
    }
  }
  return [...bySeq.values()].sort((a, b) => a.sequenceNo - b.sequenceNo);
}
