// File: test/routing.test.tsx
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resetBookingStore } from '../src/domain/booking-data.ts';
import { createAppRoutes } from '../src/router.tsx';

beforeEach(() => {
  resetBookingStore();
});

afterEach(() => {
  cleanup();
});

describe('Modul 05 React · React Router v8, SearchParams, Loader/Action & Lazy Route', () => {
  it('merender nested Outlet, memfilter URL searchParams, dan menjalankan action check-in', async () => {
    const user = userEvent.setup();
    const router = createMemoryRouter(createAppRoutes(), {
      initialEntries: ['/bookings?status=waiting&staff=Andi'],
    });

    render(<RouterProvider router={router} />);

    await waitFor(() => {
      expect(screen.getByText('Siti Rahma')).toBeTruthy();
    });
    expect(screen.getByText('Dewi Lestari')).toBeTruthy();
    expect(screen.queryByText('Budi Santoso')).toBeNull();

    // Uji aksi check-in melalui React Router Form + Action
    await user.click(screen.getByRole('button', { name: 'Check-in BK-101' }));
    await waitFor(() => {
      expect(screen.queryByText('Siti Rahma')).toBeNull();
    });
    expect(router.state.location.search).toBe('?status=waiting&staff=Andi');

    // Reset filter ke Semua melalui dropdown status
    await user.selectOptions(screen.getByLabelText('Filter status'), 'all');
    await waitFor(() => {
      expect(screen.getByText('Siti Rahma')).toBeTruthy();
    });
    expect(router.state.location.search).toBe('?staff=Andi');
  });

  it('memuat lazy detail route dan menangkap HTTP 404 di ConsoleErrorBoundary', async () => {
    const user = userEvent.setup();
    const router = createMemoryRouter(createAppRoutes(), {
      initialEntries: ['/bookings'],
    });

    render(<RouterProvider router={router} />);
    await waitFor(() => {
      expect(screen.getByText('Siti Rahma')).toBeTruthy();
    });

    await user.click(screen.getByRole('link', { name: 'Siti Rahma' }));
    await waitFor(() => {
      expect(screen.getByText('Detail Booking BK-101')).toBeTruthy();
    });
    expect(screen.getByTestId('detail-price').textContent).toMatch(/Rp\s*85\.000/);

    // Navigasi ke ID tidak dikenal -> 404 ErrorBoundary
    const errorRouter = createMemoryRouter(createAppRoutes(), {
      initialEntries: ['/bookings/UNKNOWN'],
    });
    cleanup();
    render(<RouterProvider router={errorRouter} />);
    await waitFor(() => {
      expect(screen.getByTestId('route-error').textContent).toContain('HTTP 404');
    });
  });
});
