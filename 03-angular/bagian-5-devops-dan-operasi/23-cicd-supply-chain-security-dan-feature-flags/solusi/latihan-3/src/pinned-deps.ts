// File: src/pinned-deps.ts
export function auditPinnedDependencies(deps: Record<string, string>): boolean {
  return Object.values(deps).every((ver) => /^\d+\.\d+\.\d+$/.test(ver));
}
