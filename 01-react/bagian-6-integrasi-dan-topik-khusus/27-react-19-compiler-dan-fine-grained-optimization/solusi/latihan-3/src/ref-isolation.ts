// File: src/ref-isolation.ts
export function recordRenderCountSafe(
  counterBox: { count: number },
  inCommitPhase: boolean,
): number {
  if (!inCommitPhase) {
    throw new Error('Dilarang memutasi ref counter selama fase render.');
  }
  counterBox.count += 1;
  return counterBox.count;
}
