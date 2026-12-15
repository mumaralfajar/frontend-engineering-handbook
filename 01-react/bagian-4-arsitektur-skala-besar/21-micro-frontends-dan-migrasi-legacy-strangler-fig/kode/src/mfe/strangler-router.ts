// File: src/mfe/strangler-router.ts
export interface StranglerConfig {
  modernPrefixes: readonly string[];
  canaryTenants: readonly string[];
}

export function resolveStranglerTarget({
  pathname,
  tenantSlug,
  config,
}: {
  pathname: string;
  tenantSlug: string;
  config: StranglerConfig;
}): 'modern-react' | 'legacy-app' {
  const isCanaryTenant = config.canaryTenants.includes(tenantSlug);
  const isMigratedRoute = config.modernPrefixes.some((prefix) => pathname.startsWith(prefix));
  return isCanaryTenant && isMigratedRoute ? 'modern-react' : 'legacy-app';
}
