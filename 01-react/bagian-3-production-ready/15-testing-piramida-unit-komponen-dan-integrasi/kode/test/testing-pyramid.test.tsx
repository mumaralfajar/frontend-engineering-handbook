// File: test/testing-pyramid.test.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../src/api/queue-api.ts';
import { QueuePanel } from '../src/components/queue-panel.tsx';
import { calculateServiceTotal } from '../src/domain/pricing.ts';
import { type QueueItem, useBookingFilter } from '../src/hooks/use-booking-filter.ts';
import { queueHandlers, resetQueueDb } from '../src/mocks/queue-handlers.ts';
import { runAxeCheck } from './a11y-helper.ts';

const server = setupServer(...queueHandlers);

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => resetQueueDb());
afterEach(() => {
  server.resetHandlers();
  cleanup();
});
afterAll(() => server.close());

function createTestClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

describe('Modul 15 · Testing Piramida (Unit, Hook, Integrasi MSW 3 & A11y)', () => {
  it('unit: menghitung total integer IDR dengan diskon dan menolak nilai tidak valid', () => {
    expect(calculateServiceTotal(120000, [35000], 10)).toBe(139500);
    expect(() => calculateServiceTotal(120.5, [])).toThrow();
    expect(() => calculateServiceTotal(120000, [], Number.NaN)).toThrow();
  });

  it('hook: menguji useBookingFilter dengan renderHook untuk filter & reset', () => {
    const sample: QueueItem[] = [
      { id: 'AR-1', customerName: 'Ayu', serviceName: 'Potong', totalRupiah: 120000, status: 'MENUNGGU' },
      { id: 'AR-2', customerName: 'Budi', serviceName: 'Creambath', totalRupiah: 185000, status: 'CHECKIN' },
    ];
    const { result } = renderHook(() => useBookingFilter(sample));

    expect(result.current.filteredItems).toHaveLength(2);
    act(() => result.current.setStatusFilter('CHECKIN'));
    expect(result.current.filteredItems.map((i) => i.id)).toEqual(['AR-2']);

    act(() => result.current.resetFilters());
    expect(result.current.filteredItems).toHaveLength(2);
  });

  it('integrasi + a11y: check-in via MSW 3, pemulihan error 500 via server.use, dan 0 pelanggaran axe-core', async () => {
    const user = userEvent.setup();
    const client = createTestClient();

    const { container } = render(
      <QueryClientProvider client={client}>
        <main>
          <h1>Papan Antrean</h1>
          <QueuePanel />
        </main>
      </QueryClientProvider>,
    );

    expect(await screen.findByText(/Ayu Lestari/)).toBeTruthy();

    // A11y audit lewat axe-core pada DOM ter-render
    const violations = await runAxeCheck(container);
    expect(violations).toHaveLength(0);

    // Filter menggunakan query berbasis label aksesibel
    await user.type(screen.getByLabelText('Cari pelanggan:'), 'Ayu');
    expect(screen.queryByText(/Budi Santoso/)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Reset filter' }));
    expect(screen.getByText(/Budi Santoso/)).toBeTruthy();

    // Check-in AR-101 sukses
    await user.click(screen.getByRole('button', { name: 'Check-in AR-101' }));
    await waitFor(() => {
      expect(screen.getByTestId('m15-status-AR-101').textContent).toBe('CHECKIN');
    });

    // Check-in AR-102 ditolak 409
    await user.click(screen.getByRole('button', { name: 'Check-in AR-102' }));
    expect((await screen.findByRole('alert')).textContent).toContain('409 Konflik');
  });

  it('integrasi error 500: memulihkan daftar saat endpoint /queue awalnya gagal 500', async () => {
    server.use(
      http.get(
        `${API_BASE_URL}/queue`,
        () => HttpResponse.json({ detail: 'Server sedang gangguan (500).' }, { status: 500 }),
        { once: true },
      ),
    );

    const user = userEvent.setup();
    const client = createTestClient();

    render(
      <QueryClientProvider client={client}>
        <QueuePanel />
      </QueryClientProvider>,
    );

    expect((await screen.findByRole('alert')).textContent).toContain('500');
    await user.click(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(await screen.findByText(/Ayu Lestari/)).toBeTruthy();
  });
});
