// File: test/async-concurrent.test.tsx
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConcurrentSlotSearch } from '../src/components/concurrent-slot-search.tsx';
import { SlotDetailSuspense } from '../src/components/slot-detail-suspense.tsx';
import {
  SLOT_CATALOG,
  type SlotRecord,
  type SlotSearchFetcher,
  type TenantSlug,
} from '../src/domain/slot-search-api.ts';

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

describe('Modul 07 · Asynchronous UI & concurrent patterns', () => {
  it('membatalkan request lama dengan AbortController sehingga hasil out-of-order tidak menimpa query baru', async () => {
    const user = userEvent.setup();
    const pendingRequests: Array<{
      query: string;
      signal: AbortSignal;
      resolve: (items: readonly SlotRecord[]) => void;
    }> = [];

    const controlledFetcher: SlotSearchFetcher = ({ query, signal }) =>
      new Promise<readonly SlotRecord[]>((resolve) => {
        pendingRequests.push({ query, signal, resolve });
      });

    render(
      <ConcurrentSlotSearch
        tenantSlug="salon-melati.antrerapi.test"
        onTenantChange={() => {}}
        onSelectSlot={() => {}}
        searchFetcher={controlledFetcher}
      />,
    );

    const searchInput = screen.getByLabelText('Cari pelanggan / layanan:');
    await user.type(searchInput, 'A');
    await waitFor(() => {
      expect(pendingRequests.some((req) => req.query === 'A')).toBe(true);
    });

    await user.type(searchInput, 'yu');
    await waitFor(() => {
      expect(pendingRequests.some((req) => req.query === 'Ayu')).toBe(true);
    });

    const reqA = pendingRequests.find((req) => req.query === 'A')!;
    const reqAyu = pendingRequests.find((req) => req.query === 'Ayu')!;

    expect(reqA.signal.aborted).toBe(true);
    expect(reqAyu.signal.aborted).toBe(false);

    // Selesaikan request terbaru lebih dulu, lalu request lama belakangan
    reqAyu.resolve([SLOT_CATALOG[0]!]);
    reqA.resolve([SLOT_CATALOG[1]!]);

    await waitFor(() => {
      expect(screen.getByText('Ayu Lestari')).toBeTruthy();
    });
    expect(screen.queryByText('Budi Santoso')).toBeNull();
  });

  it('berpindah tenant memakai useTransition dengan hasil tenant sasaran', async () => {
    const user = userEvent.setup();

    function TenantHarness() {
      const [tenant, setTenant] = useState<TenantSlug>('salon-melati.antrerapi.test');
      return (
        <ConcurrentSlotSearch
          tenantSlug={tenant}
          onTenantChange={setTenant}
          onSelectSlot={() => {}}
        />
      );
    }

    render(<TenantHarness />);
    expect(await screen.findByText('Ayu Lestari')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Klinik Sehat (WITA)' }));
    expect(await screen.findByText('Citra Wijaya')).toBeTruthy();
  });

  it('merender Suspense + React 19 use() dan memulihkan rejection lewat ErrorBoundary', async () => {
    const user = userEvent.setup();
    vi.spyOn(console, 'error').mockImplementation(() => {});

    let rejectFirst!: (err: Error) => void;
    const firstPromise = new Promise<SlotRecord>((_, reject) => {
      rejectFirst = reject;
    });
    let resolveSecond!: (slot: SlotRecord) => void;
    const secondPromise = new Promise<SlotRecord>((resolve) => {
      resolveSecond = resolve;
    });

    function DetailHarness() {
      const [attempt, setAttempt] = useState(0);
      const [promise, setPromise] = useState<Promise<SlotRecord>>(firstPromise);

      return (
        <SlotDetailSuspense
          key={attempt}
          slotPromise={promise}
          onRetry={() => {
            setPromise(secondPromise);
            setAttempt((n) => n + 1);
          }}
        />
      );
    }

    await act(async () => {
      render(<DetailHarness />);
    });
    expect(screen.getByRole('status').textContent).toBe('Memuat detail slot...');

    await act(async () => {
      rejectFirst(new Error('Koneksi terputus sementara'));
    });

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Koneksi terputus sementara');

    await act(async () => {
      await user.click(screen.getByRole('button', { name: 'Coba lagi' }));
    });
    await act(async () => {
      resolveSecond(SLOT_CATALOG[0]!);
    });
    expect(await screen.findByText('Potong & Cuci Premium')).toBeTruthy();
    expect(screen.getByText('Ayu Lestari')).toBeTruthy();
  });
});
