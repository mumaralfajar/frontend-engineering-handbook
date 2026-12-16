// File: src/pyramid-health.ts
export interface TestCounts {
  readonly unit: number;
  readonly integration: number;
  readonly e2e: number;
}

export function evaluateTestingPyramidHealth(counts: TestCounts): boolean {
  const total = counts.unit + counts.integration + counts.e2e;
  if (total === 0) return false;
  return counts.integration >= counts.e2e && counts.e2e / total <= 0.2;
}
