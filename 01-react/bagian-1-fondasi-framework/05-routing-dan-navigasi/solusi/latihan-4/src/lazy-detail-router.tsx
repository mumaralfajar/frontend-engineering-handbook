// File: src/lazy-detail-router.tsx
import { isRouteErrorResponse, useRouteError, type RouteObject } from 'react-router';

function RouteErrorBox() {
  const err = useRouteError();
  const label = isRouteErrorResponse(err) ? `HTTP ${err.status}` : 'Error';
  return <p data-testid="err-box">{label}</p>;
}

export const lazyDetailRoutes: RouteObject[] = [
  {
    path: '/services/:serviceId',
    HydrateFallback: () => <p>Memuat...</p>,
    errorElement: <RouteErrorBox />,
    lazy: async () => {
      const mod = await import('./lazy-detail-screen.tsx');
      return { loader: mod.loader, Component: mod.Component };
    },
  },
];
