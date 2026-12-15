// File: test/capstone-m1.test.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { TenantProvider } from '../src/context/tenant-context.tsx';
import {
  INITIAL_BOOKINGS,
  type BookingItem,
  type BookingSearchFetcher,
  type CreateBookingPayload,
} from '../src/domain/antrerapi-data.ts';
import { createConsoleRoutes } from '../src/router.tsx';
import { BookingWizardPage } from '../src/routes/booking-wizard-page.tsx';
import { SlotSearchPage } from '../src/routes/slot-search-page.tsx';

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

afterEach(() => {
  cleanup();
});

describe('Capstone AntreRapi Milestone M1', () => {
  it('menjalankan routing React Router v8, filter URL search params, masking BR-05, dan reset tenant BR-01', async () => {
    const user = userEvent.setup();
    const queryClient = createTestQueryClient();
    const router = createMemoryRouter(createConsoleRoutes(), {
      initialEntries: ['/?status=MENUNGGU&staff=Rani'],
    });

    await act(async () => {
      render(
        <QueryClientProvider client={queryClient}>
          <TenantProvider>
            <RouterProvider router={router} />
          </TenantProvider>
        </QueryClientProvider>,
      );
    });

    expect(await screen.findByText('AR-101')).toBeTruthy();
    expect(await screen.findByText(/Detail AR-101/)).toBeTruthy();
    expect(screen.queryByText('AR-102')).toBeNull();

    // STAFF melihat nomor telepon ter-mask (BR-05), sedangkan OWNER melihat penuh
    expect(screen.getAllByText('0812-****-8901').length).toBeGreaterThan(0);

    await user.selectOptions(screen.getByLabelText('Role:'), 'OWNER');
    expect(screen.getAllByText('081234568901').length).toBeGreaterThan(0);

    // Ganti tenant mereset filter URL dan menampilkan data klinik-sehat (WITA Asia/Makassar BR-03)
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Tenant:'), {
        target: { value: 'klinik-sehat.antrerapi.test' },
      });
    });
    expect(await screen.findByText('AR-201')).toBeTruthy();
    expect(await screen.findByText(/Detail AR-201/)).toBeTruthy();
    expect(router.state.location.search).toBe('');
  });

  it('memvalidasi wizard multi-step Zod 4, fokus error summary, dan memulihkan 409 Conflict BR-04', async () => {
    const user = userEvent.setup();
    const sentKeys: string[] = [];

    const mockSubmitter = async (payload: CreateBookingPayload) => {
      sentKeys.push(payload.idempotencyKey);
      if (payload.slotLabel === '10:00') {
        return {
          ok: false as const,
          problem: {
            type: 'https://antrerapi.test/errors/slot-conflict',
            title: 'Slot sudah terisi',
            status: 409,
            detail: 'Slot 10:00 bentrok.',
            alternativeSlots: ['10:30'],
          },
        };
      }
      return { ok: true as const, bookingCode: 'AR-555', slotLabel: payload.slotLabel };
    };

    const queryClient = createTestQueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <TenantProvider>
          <BookingWizardPage submitter={mockSubmitter} />
        </TenantProvider>
      </QueryClientProvider>,
    );

    const dpInput = screen.getByLabelText(/Uang muka \/ DP/i);
    await user.clear(dpInput);
    await user.type(dpInput, '900000');
    await user.click(screen.getByRole('button', { name: 'Lanjut ke jadwal & pelanggan' }));

    const errorAlert = await screen.findByRole('alert');
    expect(errorAlert.textContent).toContain('melebihi total');
    await waitFor(() => {
      expect(document.activeElement).toBe(errorAlert);
    });

    await user.clear(dpInput);
    await user.type(dpInput, '50000');
    await user.click(screen.getByRole('button', { name: 'Lanjut ke jadwal & pelanggan' }));

    await user.type(await screen.findByLabelText('Nama pelanggan'), 'Dewi Anggraini');
    await user.type(screen.getByLabelText('Nomor telepon'), '081299887766');
    await user.click(screen.getByRole('button', { name: 'Simpan booking' }));

    const conflictBanner = await screen.findByRole('alert');
    expect(conflictBanner.textContent).toContain('409 Slot sudah terisi');

    await user.click(screen.getByRole('button', { name: 'Pilih slot 10:30' }));
    await user.click(screen.getByRole('button', { name: 'Simpan booking' }));

    const successBanner = await screen.findByRole('status');
    expect(successBanner.textContent).toContain('Booking AR-555 untuk Dewi Anggraini');
    expect(sentKeys).toHaveLength(2);
    expect(sentKeys[0]).not.toBe(sentKeys[1]);
  });

  it('mencegah race condition pencarian slot memakai AbortController', async () => {
    const user = userEvent.setup();
    const pending: Array<{
      query: string;
      signal: AbortSignal;
      resolve: (items: readonly BookingItem[]) => void;
    }> = [];

    const controlledFetcher: BookingSearchFetcher = ({ query, signal }) =>
      new Promise<readonly BookingItem[]>((resolve) => {
        pending.push({ query, signal, resolve });
      });

    render(
      <TenantProvider>
        <SlotSearchPage fetcher={controlledFetcher} />
      </TenantProvider>,
    );

    const searchBox = screen.getByLabelText('Kata kunci:');
    await user.type(searchBox, 'A');
    await waitFor(() => expect(pending.some((p) => p.query === 'A')).toBe(true));

    await user.type(searchBox, 'yu');
    await waitFor(() => expect(pending.some((p) => p.query === 'Ayu')).toBe(true));

    const first = pending.find((p) => p.query === 'A')!;
    const second = pending.find((p) => p.query === 'Ayu')!;

    expect(first.signal.aborted).toBe(true);
    expect(second.signal.aborted).toBe(false);

    second.resolve([INITIAL_BOOKINGS[0]!]);
    first.resolve([INITIAL_BOOKINGS[1]!]);

    await waitFor(() => {
      expect(screen.getByText('Ayu Lestari')).toBeTruthy();
    });
    expect(screen.queryByText('Budi Santoso')).toBeNull();
  });
});
