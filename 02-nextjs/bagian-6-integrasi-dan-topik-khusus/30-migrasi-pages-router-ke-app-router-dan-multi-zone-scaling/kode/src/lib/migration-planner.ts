// File: src/lib/migration-planner.ts

export function auditPagesToAppRoute(
  pagesRoutes: string[],
  appRoutes: string[]
): { ok: boolean; conflicts: string[] } {
  const appSet = new Set(appRoutes);
  const conflicts = pagesRoutes.filter((route) => appSet.has(route));
  return { ok: conflicts.length === 0, conflicts };
}

export function mapLegacyDataFetcher(
  fetcher: 'getServerSideProps' | 'getStaticProps' | 'getStaticPaths'
): string {
  switch (fetcher) {
    case 'getServerSideProps':
      return 'Async Server Component + cookies()/headers()/connection() di <Suspense>';
    case 'getStaticProps':
      return 'Async Server Component + "use cache" + cacheLife()';
    case 'getStaticPaths':
      return 'generateStaticParams()';
  }
}

export function computeCdnCacheHitRatio(hits: number, misses: number): number {
  const total = hits + misses;
  if (total <= 0) return 0;
  return Math.round((hits / total) * 10000) / 100;
}

export function resolveMultiZoneTarget(pathname: string): string {
  if (pathname.startsWith('/editorial')) return 'https://editorial.nusamarket.test';
  if (pathname.startsWith('/checkout')) return 'https://checkout.nusamarket.test';
  return 'https://nusamarket.test';
}
