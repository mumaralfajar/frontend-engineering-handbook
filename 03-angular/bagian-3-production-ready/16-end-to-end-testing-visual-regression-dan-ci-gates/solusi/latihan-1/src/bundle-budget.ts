// File: src/bundle-budget.ts
export type BudgetStatus = 'PASS' | 'WARN' | 'FAIL';

export function evaluateBundleBudget(
  initialKb: number,
  maxWarningKb = 350,
  maxErrorKb = 500
): BudgetStatus {
  if (initialKb > maxErrorKb) return 'FAIL';
  if (initialKb > maxWarningKb) return 'WARN';
  return 'PASS';
}
