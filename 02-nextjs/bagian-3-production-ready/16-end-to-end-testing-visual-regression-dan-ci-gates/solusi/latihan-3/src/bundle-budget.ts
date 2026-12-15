// File: src/bundle-budget.ts
export function checkFirstLoadBudget(chunkSizesBytes: readonly number[], maxKb: number): boolean {
  const totalKb = chunkSizesBytes.reduce((sum, b) => sum + b, 0) / 1024;
  return totalKb <= maxKb;
}
