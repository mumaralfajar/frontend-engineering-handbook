// File: src/lib/multi-zones.ts
export interface RewriteRule {
  readonly source: string;
  readonly destination: string;
}

export function getZoneName(pathname: string): 'storefront' | 'editorial' | 'checkout' {
  if (pathname.startsWith('/editorial')) return 'editorial';
  if (pathname.startsWith('/checkout')) return 'checkout';
  return 'storefront';
}

export function classifyZoneNavigation(fromPath: string, toPath: string): 'soft-link' | 'hard-anchor' {
  return getZoneName(fromPath) === getZoneName(toPath) ? 'soft-link' : 'hard-anchor';
}

export function buildMultiZoneRewrites(
  editorialOrigin: string,
  checkoutOrigin: string,
): RewriteRule[] {
  return [
    { source: '/editorial/:path*', destination: `${editorialOrigin}/editorial/:path*` },
    {
      source: '/editorial-static/:path*',
      destination: `${editorialOrigin}/editorial-static/:path*`,
    },
    { source: '/checkout/:path*', destination: `${checkoutOrigin}/checkout/:path*` },
  ];
}

export function resolveStranglerTarget(
  pathname: string,
  migratedPrefixes: readonly string[],
): 'app-router' | 'legacy-spa' {
  const matched = migratedPrefixes.some((prefix) => pathname.startsWith(prefix));
  return matched ? 'app-router' : 'legacy-spa';
}
