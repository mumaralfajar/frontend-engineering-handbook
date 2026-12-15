// File: test/query-acl.test.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BookingApiError, fetchBookingsPage } from '../src/api/booking-api.ts';
import { bookingKeys } from '../src/api/booking-query-keys.ts';
import { BookingsQueryBoard } from '../src/components/bookings-query-board.tsx';
import { handlers, resetMockDb } from '../src/mocks/handlers.ts';

const server = setupServer(...handlers);

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});

beforeEach(() => {
  resetMockDb();
});

afterEach(() => {
  server.resetHandlers();
  cleanup();
});

afterAll(() => {
  server.close();
});

function createTestClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

describe('Modul 09 · TanStack Query 5, MSW 3 & ACL', () => {
  it('memetakan DTO snake_case lewat ACL dan mendukung paginasi halaman 2', async () => {
    const user = userEvent.setup();
    const client = createTestClient();

    render(
      <QueryClientProvider client={client}>
        <BookingsQueryBoard />
      </QueryClientProvider>,
    );

    expect(await screen.findByText(/Ayu Lestari/)).toBeTruthy();
    expect(screen.getByText(/0812-\*\*\*\*-8901/)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Halaman berikutnya' }));
    expect(await screen.findByText(/Budi Santoso/)).toBeTruthy();
  });

  it('melakukan optimistic update, menonaktifkan tombol saat pending, lalu rollback saat 409 Conflict', async () => {
    let releaseConflict!: () => void;
    server.use(
      http.post('https://api.antrerapi.test/v1/bookings/AR-102/checkin', async () => {
        await new Promise<void>((resolve) => {
          releaseConflict = resolve;
        });
        return HttpResponse.json(
          {
            type: 'https://antrerapi.test/errors/slot-conflict',
            title: 'Slot sudah terisi',
            status: 409,
            detail: 'Check-in AR-102 ditolak karena kursi Dimas baru saja dipakai.',
          },
          { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
        );
      }),
    );

    const user = userEvent.setup();
    const client = createTestClient();

    render(
      <QueryClientProvider client={client}>
        <BookingsQueryBoard />
      </QueryClientProvider>,
    );

    await screen.findByText(/Ayu Lestari/);
    await user.click(screen.getByRole('button', { name: 'Halaman berikutnya' }));
    await screen.findByText(/Budi Santoso/);

    await user.click(screen.getByRole('button', { name: 'Check-in AR-102' }));

    // Selama request pending: status sementara menjadi CHECKIN optimistis
    await waitFor(() => {
      expect(screen.getByTestId('status-AR-102').textContent).toBe('CHECKIN');
    });

    await act(async () => {
      releaseConflict();
    });

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('409 Slot sudah terisi');
    await waitFor(() => {
      expect(screen.getByTestId('status-AR-102').textContent).toBe('MENUNGGU');
    });
  });

  it('mengosongkan cache TanStack Query tenant lama saat switch tenant (BR-01)', async () => {
    const user = userEvent.setup();
    const client = createTestClient();

    render(
      <QueryClientProvider client={client}>
        <BookingsQueryBoard />
      </QueryClientProvider>,
    );

    await screen.findByText(/Ayu Lestari/);
    expect(client.getQueryData(bookingKeys.list('salon-melati.antrerapi.test', 1))).toBeTruthy();

    await user.selectOptions(
      screen.getByLabelText('Tenant aktif:'),
      'klinik-sehat.antrerapi.test',
    );

    expect(await screen.findByText(/Citra Wijaya/)).toBeTruthy();
    expect(client.getQueryData(bookingKeys.list('salon-melati.antrerapi.test', 1))).toBeUndefined();
  });

  it('memetakan respons error non-JSON 502 HTML menjadi BookingApiError tanpa SyntaxError', async () => {
    server.use(
      http.get('https://api.antrerapi.test/v1/bookings', () =>
        new HttpResponse('<html>502 Bad Gateway</html>', {
          status: 502,
          headers: { 'Content-Type': 'text/html' },
        }),
      ),
    );

    await expect(
      fetchBookingsPage({ tenantSlug: 'salon-melati.antrerapi.test', page: 1 }),
    ).rejects.toBeInstanceOf(BookingApiError);
  });
});
