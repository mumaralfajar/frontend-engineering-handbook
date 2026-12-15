// File: src/routes/console-layout.tsx
import { isRouteErrorResponse, NavLink, Outlet, useRouteError } from 'react-router';

export function ConsoleLayout() {
  return (
    <div className="shell">
      <header>
        <h1>AntreRapi Console · salon-melati.antrerapi.test</h1>
        <nav aria-label="Menu utama konsol">
          <NavLink to="/bookings" end>
            Daftar Booking
          </NavLink>
          <NavLink to="/staff">Jadwal Staf</NavLink>
        </nav>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}

export function ConsoleErrorBoundary() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `HTTP ${error.status}: ${error.statusText || String(error.data)}`
    : error instanceof Error
      ? error.message
      : 'Terjadi kesalahan navigasi tak terduga.';

  return (
    <section role="alert" className="shell">
      <h2>Halaman tidak dapat dimuat</h2>
      <p data-testid="route-error">{message}</p>
      <NavLink to="/bookings">Kembali ke Daftar Booking</NavLink>
    </section>
  );
}
