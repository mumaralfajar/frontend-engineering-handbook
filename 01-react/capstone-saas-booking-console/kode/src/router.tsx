// File: src/router.tsx
import { createBrowserRouter, type RouteObject } from 'react-router';
import { BookingsBoardPage } from './routes/bookings-board-page.tsx';
import { ConsoleShell } from './routes/console-shell.tsx';

export function HydrateFallback() {
  return <p role="status">Memuat modul konsol AntreRapi...</p>;
}

export function createConsoleRoutes(): RouteObject[] {
  return [
    {
      path: '/',
      element: <ConsoleShell />,
      HydrateFallback,
      children: [
        {
          index: true,
          element: <BookingsBoardPage />,
        },
        {
          path: 'booking-baru',
          lazy: async () => {
            const mod = await import('./routes/booking-wizard-page.tsx');
            return { Component: mod.BookingWizardPage };
          },
        },
        {
          path: 'cari-slot',
          lazy: async () => {
            const mod = await import('./routes/slot-search-page.tsx');
            return { Component: mod.SlotSearchPage };
          },
        },
      ],
    },
  ];
}

export function createAppRouter() {
  return createBrowserRouter(createConsoleRoutes());
}
