// File: src/nested-console-routes.tsx
import { NavLink, Outlet, type RouteObject } from 'react-router';

function ShellLayout() {
  return (
    <div>
      <nav aria-label="Navigasi">
        <NavLink to="/" end>
          Ringkasan
        </NavLink>{' '}
        <NavLink to="/services">Layanan</NavLink>
      </nav>
      <main>
        <Outlet />
      </main>
    </div>
  );
}

export const nestedConsoleRoutes: RouteObject[] = [
  {
    path: '/',
    element: <ShellLayout />,
    children: [
      { index: true, element: <h1>Ringkasan Harian</h1> },
      { path: 'services', element: <h1>Daftar Layanan</h1> },
    ],
  },
];
