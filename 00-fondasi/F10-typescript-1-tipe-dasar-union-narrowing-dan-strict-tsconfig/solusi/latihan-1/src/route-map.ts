// File: src/route-map.ts
export type AccessRole = 'public' | 'member' | 'admin';

export interface RoutePolicy {
  readonly path: `/${string}`;
  readonly minRole: AccessRole;
  readonly trackPageview: boolean;
}

export const APP_ROUTES = {
  home: { path: '/', minRole: 'public', trackPageview: true },
  checkout: { path: '/checkout', minRole: 'member', trackPageview: true },
  audit: { path: '/admin/audit', minRole: 'admin', trackPageview: false },
} as const satisfies Record<string, RoutePolicy>;

export type AppRouteKey = keyof typeof APP_ROUTES;

const ROLE_WEIGHT: Record<AccessRole, number> = {
  public: 0,
  member: 1,
  admin: 2,
};

export function canVisitRoute(routeKey: AppRouteKey, currentRole: AccessRole): boolean {
  const policy = APP_ROUTES[routeKey];
  return ROLE_WEIGHT[currentRole] >= ROLE_WEIGHT[policy.minRole];
}
