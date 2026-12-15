// File: src/streaming-bridge.ts
export function splitBlockingQueries(queries: readonly { name: string; critical: boolean }[]) {
  return {
    aboveTheFoldAwait: queries.filter((q) => q.critical).map((q) => q.name),
    streamedSuspense: queries.filter((q) => !q.critical).map((q) => q.name),
  };
}
