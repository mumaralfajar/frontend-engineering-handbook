// File: test/capstone-m2.test.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { capstoneKeys } from '../src/api/capstone-query-keys.ts';
import { TenantProvider } from '../src/context/tenant-context.tsx';
import { INITIAL_BOOKINGS } from '../src/domain/antrerapi-data.ts';
import type { CapstoneSseSource } from '../src/hooks/use-capstone-sse.ts';
import { capstoneHandlers, resetCapstoneMockDb } from '../src/mocks/capstone-handlers.ts';
import { createConsoleRoutes } from '../src/router.tsx';
import { LiveSchedulerPage } from '../src/routes/live-scheduler-page.tsx';

const server = setupServer(...capstoneHandlers);

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});

beforeEach(() => {
  resetCapstoneMockDb();
  localStorage.clear();
});

afterEach(() => {
  server.resetHandlers();
  cleanup();
  vi.useRealTimers();
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    value: 'visible',
  });
});

afterAll(() => {
  server.close();
});

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

describe('Capstone AntreRapi Milestone M2', () => {
  it('mengisolasi cache TanStack Query per tenant (BR-01), menyimpan mode rapat Zustand persist, dan check-in via MSW 3', async () => {
    const user = userEvent.setup();
    const queryClient = createTestQueryClient();
    const router = createMemoryRouter(createConsoleRoutes(), {
      initialEntries: ['/jadwal-live'],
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

    const ar101Status = await screen.findByTestId('m2-status-AR-101');
    expect(ar101Status.textContent).toBe('MENUNGGU');
    expect(queryClient.getQueryData(capstoneKeys.bookings('salon-melati.antrerapi.test'))).toBeDefined();

    // Toggle mode rapat via Zustand useShallow + persist
    await user.click(screen.getByRole('button', { name: 'Mode standar' }));
    expect(screen.getByRole('button', { name: 'Mode rapat' })).toBeTruthy();
    expect(localStorage.getItem('antrerapi-capstone-ui-v1')).toContain('"compactDensity":true');

    // AR-102 sudah CHECKIN sehingga tombolnya nonaktif
    const ar102Btn = screen.getByRole('button', { name: 'Check-in AR-102' }) as HTMLButtonElement;
    expect(ar102Btn.disabled).toBe(true);

    // Check-in AR-101 sukses via MSW handler -> status menjadi CHECKIN
    await user.click(screen.getByRole('button', { name: 'Check-in AR-101' }));
    await waitFor(() => {
      expect(screen.getByTestId('m2-status-AR-101').textContent).toBe('CHECKIN');
    });

    // Pindah tenant (BR-01): cache tenant lama dibersihkan total
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Tenant:'), {
        target: { value: 'klinik-sehat.antrerapi.test' },
      });
    });
    await waitFor(() => {
      expect(
        queryClient.getQueryData(capstoneKeys.bookings('salon-melati.antrerapi.test')),
      ).toBeUndefined();
      expect(
        queryClient.getQueryData(capstoneKeys.bookings('klinik-sehat.antrerapi.test')),
      ).toBeDefined();
    });
  });

  it('melakukan optimistic update MENUNGGU -> CHECKIN lalu rollback & tampilkan slot alternatif (BR-04) saat MSW menolak 409', async () => {
    let releaseConflict!: () => void;
    server.use(
      http.post('https://api.antrerapi.test/v1/bookings/AR-101/checkin', async () => {
        await new Promise<void>((resolve) => {
          releaseConflict = resolve;
        });
        return HttpResponse.json(
          {
            type: 'https://antrerapi.test/errors/slot-conflict',
            title: 'Slot sudah terisi',
            status: 409,
            detail: 'Konflik simulasi AR-101',
            alternativeSlots: ['10:30', '11:30'],
          },
          { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
        );
      }),
    );

    const user = userEvent.setup();
    const queryClient = createTestQueryClient();

    render(
      <QueryClientProvider client={queryClient}>
        <TenantProvider>
          <LiveSchedulerPage />
        </TenantProvider>
      </QueryClientProvider>,
    );

    expect((await screen.findByTestId('m2-status-AR-101')).textContent).toBe('MENUNGGU');

    await user.click(screen.getByRole('button', { name: 'Check-in AR-101' }));

    // Optimistic update langsung mengubah MENUNGGU -> CHECKIN sebelum server membalas
    await waitFor(() => {
      expect(screen.getByTestId('m2-status-AR-101').textContent).toBe('CHECKIN');
    });

    await act(async () => {
      releaseConflict();
    });

    // Rollback mengembalikan status ke MENUNGGU dan menampilkan slot alternatif BR-04
    await waitFor(() => {
      expect(screen.getByTestId('m2-status-AR-101').textContent).toBe('MENUNGGU');
    });
    expect(screen.getByRole('alert').textContent).toContain('Slot sudah terisi');
    await user.click(screen.getByRole('button', { name: '10:30' }));
    expect(screen.getByRole('status').textContent).toContain('10:30');
  });

  it('memenuhi aksesibilitas WCAG 2.2 AA untuk roving tabindex, pengembalian fokus Escape Radix, dan role="status"', async () => {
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

    fireEvent.keyDown(slot1000, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Slot 11:00' }));

    fireEvent.keyDown(screen.getByRole('radio', { name: 'Slot 11:00' }), { key: 'End' });
    expect(document.activeElement).toBe(slot1300);

    fireEvent.keyDown(slot1300, { key: 'Home' });
    expect(document.activeElement).toBe(slot0900);

    const trigger = screen.getByRole('button', { name: 'Buka konfirmasi slot 09:00' });
    await user.click(trigger);
    expect(screen.getByRole('dialog')).toBeTruthy();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);

    await user.click(trigger);
    await user.click(screen.getByRole('button', { name: 'Kunci slot' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(screen.getByRole('status').textContent).toContain('Slot 09:00');
  });

  it('memperbarui papan antrean via EventSource SSE dengan throttling 200 ms, backoff reconnect, dan visibility pause', async () => {
    vi.useFakeTimers();
    const queryClient = createTestQueryClient();
    const sources: Array<CapstoneSseSource & { closed: boolean }> = [];

    render(
      <QueryClientProvider client={queryClient}>
        <TenantProvider>
          <LiveSchedulerPage
            createEventSource={() => {
              const s: CapstoneSseSource & { closed: boolean } = {
                onopen: null,
                onmessage: null,
                onerror: null,
                closed: false,
                close: () => {
                  s.closed = true;
                },
              };
              sources.push(s);
              return s;
            }}
          />
        </TenantProvider>
      </QueryClientProvider>,
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });

    const first = sources[0]!;
    act(() => {
      first.onopen?.();
      first.onmessage?.({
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

    // Error memicu backoff reconnect 500ms
    act(() => {
      first.onerror?.();
    });
    expect(first.closed).toBe(true);
    expect(screen.getByTestId('capstone-sse-status').textContent).toBe('reconnecting');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(505);
    });
    expect(sources.length).toBeGreaterThanOrEqual(2);

    // Tab hidden menjeda stream
    act(() => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        value: 'hidden',
      });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.getByTestId('capstone-sse-status').textContent).toBe('paused');
  });
});
