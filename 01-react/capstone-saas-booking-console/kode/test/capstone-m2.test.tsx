// File: test/capstone-m2.test.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { capstoneKeys } from '../src/api/capstone-query-keys.ts';
import { TenantProvider } from '../src/context/tenant-context.tsx';
import { INITIAL_BOOKINGS } from '../src/domain/antrerapi-data.ts';
import type { CapstoneSseSource } from '../src/hooks/use-capstone-sse.ts';
import { createConsoleRoutes } from '../src/router.tsx';
import { type CheckinActionFn, LiveSchedulerPage } from '../src/routes/live-scheduler-page.tsx';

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
  vi.useRealTimers();
});

describe('Capstone AntreRapi Milestone M2', () => {
  it('mengisolasi cache TanStack Query per tenant (BR-01) dan menangani konflik 409', async () => {
    const user = userEvent.setup();
    const queryClient = createTestQueryClient();
    const router = createMemoryRouter(createConsoleRoutes(), {
      initialEntries: ['/jadwal-live'],
    });

    render(
      <QueryClientProvider client={queryClient}>
        <TenantProvider>
          <RouterProvider router={router} />
        </TenantProvider>
      </QueryClientProvider>,
    );

    const ar102Status = await screen.findByTestId('m2-status-AR-102');
    expect(ar102Status.textContent).toBe('CHECKIN');
    expect(queryClient.getQueryData(capstoneKeys.bookings('salon-melati.antrerapi.test'))).toBeDefined();

    // Check-in AR-102 ditolak 409 -> tampilkan banner konflik dan pertahankan status semula
    await user.click(screen.getByRole('button', { name: 'Check-in AR-102' }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Slot sudah terisi');
    });
    expect(screen.getByTestId('m2-status-AR-102').textContent).toBe('CHECKIN');

    // Check-in AR-101 sukses -> status menjadi CHECKIN
    await user.click(screen.getByRole('button', { name: 'Check-in AR-101' }));
    await waitFor(() => {
      expect(screen.getByTestId('m2-status-AR-101').textContent).toBe('CHECKIN');
    });

    // Pindah tenant (BR-01): cache tenant lama dibersihkan total
    await user.selectOptions(screen.getByLabelText('Tenant:'), 'klinik-sehat.antrerapi.test');
    await waitFor(() => {
      expect(
        queryClient.getQueryData(capstoneKeys.bookings('salon-melati.antrerapi.test')),
      ).toBeUndefined();
      expect(
        queryClient.getQueryData(capstoneKeys.bookings('klinik-sehat.antrerapi.test')),
      ).toBeDefined();
    });
  });

  it('melakukan optimistic update MENUNGGU -> CHECKIN lalu rollback saat server menolak 409', async () => {
    const user = userEvent.setup();
    const queryClient = createTestQueryClient();
    let resolveCheckin!: (result: Awaited<ReturnType<CheckinActionFn>>) => void;
    const deferredCheckin: CheckinActionFn = () =>
      new Promise((resolve) => {
        resolveCheckin = resolve;
      });

    render(
      <QueryClientProvider client={queryClient}>
        <TenantProvider>
          <LiveSchedulerPage onCheckinAction={deferredCheckin} />
        </TenantProvider>
      </QueryClientProvider>,
    );

    expect(await screen.findByTestId('m2-status-AR-101')).toBeTruthy();
    expect(screen.getByTestId('m2-status-AR-101').textContent).toBe('MENUNGGU');

    await user.click(screen.getByRole('button', { name: 'Check-in AR-101' }));

    // Optimistic update langsung mengubah MENUNGGU -> CHECKIN sebelum server membalas
    await waitFor(() => {
      expect(screen.getByTestId('m2-status-AR-101').textContent).toBe('CHECKIN');
    });

    await act(async () => {
      resolveCheckin({
        ok: false,
        problem: {
          type: 'https://antrerapi.test/errors/slot-conflict',
          title: 'Slot sudah terisi',
          status: 409,
          detail: 'Konflik simulasi AR-101',
        },
      });
    });

    // Rollback mengembalikan status ke MENUNGGU dan menampilkan alert
    await waitFor(() => {
      expect(screen.getByTestId('m2-status-AR-101').textContent).toBe('MENUNGGU');
    });
    expect(screen.getByRole('alert').textContent).toContain('Slot sudah terisi');
  });

  it('memenuhi aksesibilitas WCAG 2.2 AA untuk roving tabindex kalender dan dialog konfirmasi Radix', async () => {
    const user = userEvent.setup();
    const queryClient = createTestQueryClient();

    render(
      <QueryClientProvider client={queryClient}>
        <TenantProvider>
          <LiveSchedulerPage />
        </TenantProvider>
      </QueryClientProvider>,
    );

    const slot0900 = await screen.findByRole('radio', { name: 'Slot 09:00' });
    const slot1000 = screen.getByRole('radio', { name: 'Slot 10:00' });
    const slot1300 = screen.getByRole('radio', { name: 'Slot 13:00' });

    slot0900.focus();
    fireEvent.keyDown(slot0900, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(slot1000);

    fireEvent.keyDown(slot1000, { key: 'End' });
    expect(document.activeElement).toBe(slot1300);

    fireEvent.keyDown(slot1300, { key: 'Home' });
    expect(document.activeElement).toBe(slot0900);

    await user.click(screen.getByRole('button', { name: 'Buka konfirmasi slot 09:00' }));
    expect(screen.getByRole('dialog')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Kunci slot' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(screen.getByRole('status').textContent).toContain('Slot 09:00');
  });

  it('memperbarui papan antrean via EventSource SSE dengan batch throttling 200 ms', async () => {
    vi.useFakeTimers();
    const queryClient = createTestQueryClient();
    let fakeSource: CapstoneSseSource | null = null;

    render(
      <QueryClientProvider client={queryClient}>
        <TenantProvider>
          <LiveSchedulerPage
            createEventSource={() => {
              fakeSource = {
                onopen: null,
                onmessage: null,
                onerror: null,
                close: () => {},
              };
              return fakeSource;
            }}
          />
        </TenantProvider>
      </QueryClientProvider>,
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });

    expect(screen.getByTestId('capstone-sse-status')).toBeTruthy();

    act(() => {
      fakeSource?.onopen?.();
      fakeSource?.onmessage?.({
        data: JSON.stringify({
          ...INITIAL_BOOKINGS[1],
          tenantSlug: 'salon-melati.antrerapi.test',
          status: 'SELESAI',
        }),
      });
    });

    // Sebelum jendela throttle 200 ms habis, status belum berubah
    expect(screen.getByTestId('m2-status-AR-102').textContent).toBe('CHECKIN');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(205);
    });

    expect(screen.getByTestId('capstone-sse-status').textContent).toBe('connected');
    expect(screen.getByTestId('m2-status-AR-102').textContent).toBe('SELESAI');
  });
});
