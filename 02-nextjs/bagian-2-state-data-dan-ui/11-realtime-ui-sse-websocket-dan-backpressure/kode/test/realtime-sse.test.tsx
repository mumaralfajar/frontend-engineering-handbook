// File: test/realtime-sse.test.tsx
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET } from '../src/app/api/orders/[orderId]/stream/route';
import { OrderStatusLive } from '../src/components/order-status-live';
import { StockCoalescer, computeBackoffDelayMs } from '../src/lib/backpressure-buffer';

afterEach(() => {
  cleanup();
});

describe('Modul 11 Next.js — SSE ReadableStream & Backpressure', () => {
  it('mengirim event SSE QRIS melalui ReadableStream Route Handler', async () => {
    const controller = new AbortController();
    const res = await GET(
      new Request('https://nusamarket.test/api/orders/INV-1/stream', {
        signal: controller.signal,
      }),
      { params: Promise.resolve({ orderId: 'INV-1' }) },
    );

    expect(res.headers.get('Content-Type')).toContain('text/event-stream');
    const text = await res.text();
    expect(text).toContain('WAITING_PAYMENT');
    expect(text).toContain('PAID');
  });

  it('menggabungkan tick burst di StockCoalescer dan menghitung backoff eksponensial', () => {
    const buffer = new StockCoalescer(2);
    buffer.push({ productId: 'NM-101', stock: 10 });
    buffer.push({ productId: 'NM-101', stock: 7 });
    buffer.push({ productId: 'NM-102', stock: 4 });
    buffer.push({ productId: 'NM-103', stock: 9 });

    expect(buffer.size()).toBe(2);
    expect(buffer.flush()).toEqual([
      { productId: 'NM-102', stock: 4 },
      { productId: 'NM-103', stock: 9 },
    ]);
    expect(computeBackoffDelayMs(3, 500, 15_000)).toBe(4000);
  });

  it('memperbarui status UI dan memanggil onTerminalSync saat PAID', async () => {
    const onTerminalSync = vi.fn();
    let emitStatus: ((status: string) => void) | undefined;
    const closeSpy = vi.fn();

    const { unmount } = render(
      <OrderStatusLive
        orderId="INV-99"
        onTerminalSync={onTerminalSync}
        connectStream={(_id, cb) => {
          emitStatus = cb;
          return { close: closeSpy };
        }}
      />,
    );

    await act(async () => {
      emitStatus?.('PAID');
    });

    expect(screen.getByTestId('live-qris-status').textContent).toContain('PAID');
    expect(onTerminalSync).toHaveBeenCalledTimes(1);

    unmount();
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });
});
