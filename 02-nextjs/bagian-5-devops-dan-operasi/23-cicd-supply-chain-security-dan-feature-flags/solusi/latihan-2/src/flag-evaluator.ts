// File: src/flag-evaluator.ts

export interface FlagContext {
  targetingKey: string;
  tenantId?: string;
}

export interface FlagRule {
  rolloutPercentage: number;
  allowTenants?: string[];
}

function hashBucket(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 100;
}

export function evaluateFlag(
  flagKey: string,
  context: FlagContext,
  rule: FlagRule
): boolean {
  if (context.tenantId && rule.allowTenants?.includes(context.tenantId)) {
    return true;
  }
  if (rule.rolloutPercentage <= 0) return false;
  if (rule.rolloutPercentage >= 100) return true;
  return hashBucket(`${flagKey}:${context.targetingKey}`) < rule.rolloutPercentage;
}
