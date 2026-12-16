// File: src/coverage-gate.ts
export function evaluateCoverageGate(
  linesPct: number,
  branchesPct: number,
  minLines = 80,
  minBranches = 75
): boolean {
  return linesPct >= minLines && branchesPct >= minBranches;
}
