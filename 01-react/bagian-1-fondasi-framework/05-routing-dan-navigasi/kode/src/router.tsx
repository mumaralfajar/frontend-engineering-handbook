// File: src/router.tsx
import { redirect, type RouteObject } from 'react-router';
import { bookingsAction, bookingsLoader, BookingsPage } from './routes/bookings-page.tsx';
import { ConsoleErrorBoundary, ConsoleLayout } from './routes/console-layout.tsx';

function StaffOverviewPage() {
  return (
    <section aria-label="Jadwal Staf">
      <h2>Jadwal Staf Cabang</h2>
      <p>Staf aktif hari ini: Andi (10:00–18:00 WIB) dan Rina (09:00–17:00 WIB).</p>
    </section>
  );
}

export function createAppRoutes(): RouteObject[] {
  return [
    {
      path: '/',
      element: <ConsoleLayout />,
      errorElement: <ConsoleErrorBoundary />,
      HydrateFallback: () => <p>Memuat konsol...</p>,
      children: [
        {
          index: true,
          loader: () => redirect('/bookings'),
        },
        {
          path: 'bookings',
          loader: bookingsLoader,
          action: bookingsAction,
          element: <BookingsPage />,
        },
        {
          path: 'bookings/:bookingId',
          lazy: async () => {
            const mod = await import('./routes/booking-detail-page.tsx');
            return {
              loader: mod.loader,
              Component: mod.Component,
            };
          },
        },
        {
          path: 'staff',
          element: <StaffOverviewPage />,
        },
      ],
    },
  ];
}
