// File: src/lib/feature-flags.ts

export interface EvaluationContext {
  targetingKey: string;
  tenantId?: string;
}

export interface BooleanFlagRule {
  key: string;
  defaultValue: boolean;
  rolloutPercentage: number;
  allowTenants?: string[];
}

export function deterministicBucket(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % 100;
}

export function evaluateBooleanFlag(
  rule: BooleanFlagRule,
  context: EvaluationContext
): boolean {
  if (
    context.tenantId &&
    rule.allowTenants &&
    rule.allowTenants.includes(context.tenantId)
  ) {
    return true;
  }

  if (rule.rolloutPercentage <= 0) return rule.defaultValue;
  if (rule.rolloutPercentage >= 100) return true;

  const bucket = deterministicBucket(`${rule.key}:${context.targetingKey}`);
  return bucket < rule.rolloutPercentage;
}

export const CHECKOUT_V2_FLAG: BooleanFlagRule = {
  key: 'nusamarket.checkout-v2',
  defaultValue: false,
  rolloutPercentage: 25,
  allowTenants: ['tenant-beta'],
};
