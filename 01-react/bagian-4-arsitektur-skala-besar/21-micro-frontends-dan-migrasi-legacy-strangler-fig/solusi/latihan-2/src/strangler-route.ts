// File: src/strangler-route.ts
export function resolveStranglerRoute(
  pathname: string,
  tenantSlug: string,
  canaryTenants: readonly string[],
): 'modern' | 'legacy' {
  if (!canaryTenants.includes(tenantSlug)) return 'legacy';
  return pathname.startsWith('/v2/') ? 'modern' : 'legacy';
}
