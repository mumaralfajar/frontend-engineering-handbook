// File: src/route-conflict.ts

export function auditPagesToAppRoute(
  pagesRoutes: string[],
  appRoutes: string[]
): { ok: boolean; conflicts: string[] } {
  const appSet = new Set(appRoutes);
  const conflicts = pagesRoutes.filter((r) => appSet.has(r));
  return { ok: conflicts.length === 0, conflicts };
}
