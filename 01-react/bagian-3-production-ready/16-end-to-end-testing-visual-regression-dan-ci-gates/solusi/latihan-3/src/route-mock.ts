// File: src/route-mock.ts
export interface MockRouteResponse {
  status: number;
  body: Record<string, unknown>;
}

export function createRouteMockRegistry(
  routes: ReadonlyArray<{ pattern: string; response: MockRouteResponse }>,
) {
  return {
    resolve(url: string): MockRouteResponse | null {
      const matched = routes.find((r) => url.includes(r.pattern));
      return matched ? matched.response : null;
    },
  };
}
