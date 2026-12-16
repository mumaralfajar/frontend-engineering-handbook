// File: src/openfeature-eval.ts
export interface FlagRule {
  readonly enabled: boolean;
  readonly allowedBranches?: readonly string[];
}

export function evaluateFeatureFlag(
  rule: FlagRule | undefined,
  branchCode: string,
  defaultValue = false
): boolean {
  if (!rule || !rule.enabled) return false;
  if (!rule.allowedBranches) return true;
  return rule.allowedBranches.includes(branchCode) || defaultValue;
}
