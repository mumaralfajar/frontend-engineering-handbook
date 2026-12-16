// File: src/lazy-audit.ts

export interface RouteLike {
  path: string;
  redirectTo?: string;
  loadComponent?: unknown;
  loadChildren?: unknown;
}

export function auditLazyRoutes(routes: RouteLike[]): string[] {
  return routes
    .filter((r) => !r.redirectTo && !r.loadComponent && !r.loadChildren)
    .map((r) => r.path);
}
