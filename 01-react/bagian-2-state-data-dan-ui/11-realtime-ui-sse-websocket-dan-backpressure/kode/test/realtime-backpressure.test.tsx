// File: test/realtime-backpressure.test.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/app.tsx';
import { LiveQueueBoard } from '../src/components/live-queue-board.tsx';
import { computeBackoffMs } from '../src/domain/realtime-queue.ts';
import type { EventSourceLike } from '../src/hooks/use-queue-sse.ts';
import { useQueueWebSocket, type WebSocketLike } from '../src/hooks/use-queue-websocket.ts';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    value: 'visible',
  });
  cleanup();
});

function createFakeEventSourceHarness() {
  const instances: Array<EventSourceLike & { closed: boolean }> = [];
  const factory = () => {
    const es: EventSourceLike & { closed: boolean } = {
      onopen: null,
      onmessage: null,
      onerror: null,
      closed: false,
      close: () => {
        es.closed = true;
      },
    };
    instances.push(es);
    return es;
  };
  return { instances, factory };
}

describe('Modul 11 · Real-time SSE, Backpressure & useOptimistic', () => {
  it('menghitung exponential backoff dengan batas maksimum', () => {
    expect(computeBackoffMs(0, 500, 4000)).toBe(500);
    expect(computeBackoffMs(1, 500, 4000)).toBe(1000);
    expect(computeBackoffMs(2, 500, 4000)).toBe(2000);
    expect(computeBackoffMs(5, 500, 4000)).toBe(4000);
  });

  it('menggabungkan burst 20 event SSE via batching, reconnect backoff, dan Page Visibility API', async () => {
    vi.useFakeTimers();
    const { instances, factory } = createFakeEventSourceHarness();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const setQueryDataSpy = vi.spyOn(client, 'setQueryData');

    render(
      <QueryClientProvider client={client}>
        <LiveQueueBoard
          tenantSlug="salon-melati.antrerapi.test"
          createEventSource={factory}
          flushIntervalMs={200}
          baseBackoffMs={500}
        />
      </QueryClientProvider>,
    );

    const firstStream = instances[0]!;
    await act(async () => {
      firstStream.onopen?.();
    });
    expect(screen.getByTestId('sse-status').textContent).toBe('connected');

    // Burst 20 pesan untuk 10 tiket + 1 pesan tenant lain yang harus diabaikan (BR-01)
    await act(async () => {
      firstStream.onmessage?.({
        data: JSON.stringify({
          type: 'ticket_updated',
          ticket: {
            id: 'Q-999',
            tenantSlug: 'klinik-sehat.antrerapi.test',
            customerName: 'Tenant Bocor',
            status: 'MENUNGGU',
            updatedAtIso: '2026-12-16T03:00:00.000Z',
          },
        }),
      });
      for (let i = 1; i <= 20; i += 1) {
        const ticketId = `Q-${String((i % 10) + 10)}`;
        firstStream.onmessage?.({
          data: JSON.stringify({
            type: 'ticket_updated',
            ticket: {
              id: ticketId,
              tenantSlug: 'salon-melati.antrerapi.test',
              customerName: `Pelanggan ${ticketId}`,
              status: 'MENUNGGU',
              updatedAtIso: '2026-12-16T03:00:00.000Z',
            },
          }),
        });
      }
    });
    expect(screen.queryByText(/Pelanggan Q-10/)).toBeNull();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(205);
    });
    expect(setQueryDataSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Pelanggan Q-10/)).toBeTruthy();
    expect(screen.queryByText(/Tenant Bocor/)).toBeNull();

    // Error memicu reconnecting lalu reconnect setelah backoff 500ms
    await act(async () => {
      firstStream.onerror?.();
    });
    expect(firstStream.closed).toBe(true);
    expect(screen.getByTestId('sse-status').textContent).toBe('reconnecting');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(505);
    });
    expect(instances).toHaveLength(2);
    await act(async () => {
      instances[1]!.onopen?.();
    });
    expect(screen.getByTestId('sse-status').textContent).toBe('connected');

    // Tab disembunyikan -> paused, lalu visible -> sambung ulang
    await act(async () => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        value: 'hidden',
      });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.getByTestId('sse-status').textContent).toBe('paused');

    await act(async () => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        value: 'visible',
      });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(instances).toHaveLength(3);
  });

  it('memperbarui status seketika via React 19 useOptimistic dan rollback saat mutasi ditolak', async () => {
    const user = userEvent.setup();
    const { factory } = createFakeEventSourceHarness();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    let rejectOrResolve!: (res: { ok: false; message: string }) => void;

    render(
      <QueryClientProvider client={client}>
        <LiveQueueBoard
          tenantSlug="salon-melati.antrerapi.test"
          createEventSource={factory}
          onCheckinTicket={() =>
            new Promise((resolve) => {
              rejectOrResolve = resolve;
            })
          }
        />
      </QueryClientProvider>,
    );

    expect(screen.getByTestId('ticket-status-Q-01').textContent).toBe('MENUNGGU');
    await user.click(screen.getByRole('button', { name: 'Check-in Q-01' }));

    expect(screen.getByTestId('ticket-status-Q-01').textContent).toBe('CHECKIN');

    await act(async () => {
      rejectOrResolve({ ok: false, message: '409 Slot sedang dipakai.' });
    });

    expect((await screen.findByRole('alert')).textContent).toBe('409 Slot sedang dipakai.');
    expect(screen.getByTestId('ticket-status-Q-01').textContent).toBe('MENUNGGU');
  });

  it('mendukung WebSocket dua arah dengan batching dan reconnect backoff', async () => {
    vi.useFakeTimers();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const sent: string[] = [];
    const sockets: Array<WebSocketLike & { closed: boolean }> = [];

    function WsHarness() {
      const { connectionState, sendCheckin } = useQueueWebSocket({
        tenantSlug: 'salon-melati.antrerapi.test',
        flushIntervalMs: 150,
        baseBackoffMs: 400,
        createWebSocket: () => {
          const ws: WebSocketLike & { closed: boolean } = {
            onopen: null,
            onmessage: null,
            onerror: null,
            onclose: null,
            closed: false,
            send: (payload) => sent.push(payload),
            close: () => {
              ws.closed = true;
            },
          };
          sockets.push(ws);
          return ws;
        },
      });
      return (
        <div>
          <span data-testid="ws-state">{connectionState}</span>
          <button type="button" onClick={() => sendCheckin('Q-01')}>
            WS Check-in
          </button>
        </div>
      );
    }

    render(
      <QueryClientProvider client={client}>
        <WsHarness />
      </QueryClientProvider>,
    );

    await act(async () => {
      sockets[0]!.onopen?.();
    });
    expect(screen.getByTestId('ws-state').textContent).toBe('connected');

    fireEventClick(screen.getByRole('button', { name: 'WS Check-in' }));
    expect(sent).toHaveLength(1);
    expect(JSON.parse(sent[0]!)).toEqual({
      type: 'checkin_request',
      tenantSlug: 'salon-melati.antrerapi.test',
      ticketId: 'Q-01',
    });

    await act(async () => {
      sockets[0]!.onmessage?.({
        data: JSON.stringify({
          type: 'ticket_updated',
          ticket: {
            id: 'Q-77',
            tenantSlug: 'salon-melati.antrerapi.test',
            customerName: 'Nadia WS',
            status: 'CHECKIN',
            updatedAtIso: '2026-12-16T03:00:00.000Z',
          },
        }),
      });
      await vi.advanceTimersByTimeAsync(160);
    });
    expect(client.getQueryData(['antrerapi', 'tenant', 'salon-melati.antrerapi.test', 'live-queue'])).toBeDefined();

    await act(async () => {
      sockets[0]!.onclose?.();
    });
    expect(screen.getByTestId('ws-state').textContent).toBe('reconnecting');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(410);
    });
    expect(sockets).toHaveLength(2);
  });

  it('membersihkan cache tenant lama saat switch tenant di App (BR-01)', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByText(/Ayu Lestari/)).toBeTruthy();
    await user.selectOptions(screen.getByLabelText('Pilih tenant'), 'klinik-sehat.antrerapi.test');
    expect(screen.queryByText(/Ayu Lestari/)).toBeNull();
  });
});

function fireEventClick(element: HTMLElement) {
  element.click();
}
