// File: src/budget-check.ts

export function checkInitialBudgetKb(actualKb: number, maxKb = 500): boolean {
  return actualKb > 0 && actualKb <= maxKb;
}
