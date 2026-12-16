// File: src/inp-budget.ts
export type InpRating = 'GOOD' | 'NEEDS_IMPROVEMENT' | 'POOR';

export function classifyInpBudget(inpMs: number): InpRating {
  if (inpMs <= 200) return 'GOOD';
  if (inpMs <= 500) return 'NEEDS_IMPROVEMENT';
  return 'POOR';
}
