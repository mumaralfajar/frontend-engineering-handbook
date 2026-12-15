// File: test/booking-detail-suspense.test.tsx
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BookingDetailSuspense, type BookingSummary } from '../src/booking-detail-suspense.tsx';

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

describe('Latihan 4 · BookingDetailSuspense', () => {
  it('menampilkan fallback Suspense lalu data dari React 19 use()', async () => {
    let resolveFn!: (v: BookingSummary) => void;
    const promise = new Promise<BookingSummary>((resolve) => {
      resolveFn = resolve;
    });

    await act(async () => {
      render(<BookingDetailSuspense promise={promise} />);
    });
    expect(screen.getByRole('status').textContent).toBe('Memuat ringkasan...');

    await act(async () => {
      resolveFn({ id: 'BK-77', customer: 'Laras', service: 'Hair Spa' });
    });
    expect(await screen.findByText('BK-77: Laras — Hair Spa')).toBeTruthy();
  });

  it('menangkap rejection lewat ErrorBoundary', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    let rejectFn!: (err: Error) => void;
    const failed = new Promise<BookingSummary>((_, reject) => {
      rejectFn = reject;
    });

    await act(async () => {
      render(<BookingDetailSuspense promise={failed} />);
    });
    await act(async () => {
      rejectFn(new Error('Server gagal merespons'));
    });
    expect((await screen.findByRole('alert')).textContent).toBe('Server gagal merespons');
  });
});
