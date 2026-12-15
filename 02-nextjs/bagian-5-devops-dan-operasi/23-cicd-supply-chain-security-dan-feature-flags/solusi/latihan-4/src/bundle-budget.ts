// File: src/bundle-budget.ts

export function findBudgetViolations(
  routes: Array<{ path: string; sizeKb: number }>,
  limitKb: number
): string[] {
  return routes
    .filter((r) => r.sizeKb > limitKb)
    .map((r) => `${r.path} exceeds ${limitKb}KB (${r.sizeKb}KB)`);
}
