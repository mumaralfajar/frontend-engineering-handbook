// File: src/strangler-target.ts
export function resolveStranglerTarget(
  routePath: string,
  migratedPrefixes: readonly string[],
  canaryBranches: readonly string[],
  branchCode: string
): 'MODERN_NG' | 'LEGACY' {
  const migrated = migratedPrefixes.some((p) => routePath.startsWith(p));
  return migrated && canaryBranches.includes(branchCode)
    ? 'MODERN_NG'
    : 'LEGACY';
}
