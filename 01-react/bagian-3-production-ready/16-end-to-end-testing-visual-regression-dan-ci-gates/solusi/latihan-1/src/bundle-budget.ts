// File: src/bundle-budget.ts
export interface ChunkSize {
  name: string;
  gzipBytes: number;
}

export function checkBundleBudget(chunks: readonly ChunkSize[], maxGzipBytes: number) {
  const violations = chunks.filter((c) => c.gzipBytes > maxGzipBytes);
  return {
    passed: violations.length === 0,
    violations,
  };
}
