// File: src/rollout-hash.ts
export function computeTenantBucket(tenantSlug: string, flagKey: string): number {
  const input = `${tenantSlug}:${flagKey}`;
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % 100;
}

export function isRolloutEnabled(tenantSlug: string, flagKey: string, percentage: number): boolean {
  if (percentage <= 0) return false;
  if (percentage >= 100) return true;
  return computeTenantBucket(tenantSlug, flagKey) < percentage;
}
