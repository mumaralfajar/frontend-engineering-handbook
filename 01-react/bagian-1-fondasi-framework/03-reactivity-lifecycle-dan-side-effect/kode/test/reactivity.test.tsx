// File: test/reactivity.test.tsx
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/app.tsx';

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe('Modul 03 React · Derived state, batching, ref cleanup & useSyncExternalStore', () => {
  it('menghitung derived state tanpa useEffect dan mengeksekusi batching 3x updater dengan akurat', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByTestId('derived-summary').textContent).toContain('2 layanan cocok');
    expect(screen.getByTestId('derived-summary').textContent).toMatch(/Rp\s*205\.000/);

    await user.type(screen.getByLabelText('Saring layanan'), 'Creambath');
    expect(screen.getByTestId('derived-summary').textContent).toContain('1 layanan cocok');
    expect(screen.getByTestId('derived-summary').textContent).toMatch(/Rp\s*120\.000/);

    await user.click(screen.getByRole('button', { name: 'Tambah 3 Slot Darurat' }));
    expect(screen.getByTestId('extra-slots').textContent).toBe('Slot tambahan: 3');
  });

  it('membersihkan interval useEffect dan memanggil ref callback cleanup saat unmount', () => {
    vi.useFakeTimers();
    const onCleanup = vi.fn();

    render(<App onTimerRefCleanup={onCleanup} />);
    expect(screen.getByTestId('ref-tag').textContent).toContain('div');

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByTestId('elapsed-seconds').textContent).toBe('Waktu aktif antrean: 3 detik');
    expect(onCleanup).not.toHaveBeenCalled();

    act(() => {
      screen.getByRole('button', { name: 'Sembunyikan Timer' }).click();
    });
    expect(onCleanup).toHaveBeenCalledTimes(1);
  });

  it('useSyncExternalStore merespons event offline dan online secara sinkron', () => {
    render(<App />);
    const navDescriptor = Object.getOwnPropertyDescriptor(window.navigator, 'onLine');
    try {
      Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => false });
      act(() => {
        window.dispatchEvent(new Event('offline'));
      });
      expect(screen.getByTestId('network-badge').textContent).toBe('Koneksi: Offline');

      Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => true });
      act(() => {
        window.dispatchEvent(new Event('online'));
      });
      expect(screen.getByTestId('network-badge').textContent).toBe('Koneksi: Online');
    } finally {
      if (navDescriptor !== undefined) {
        Object.defineProperty(window.navigator, 'onLine', navDescriptor);
      }
    }
  });
});
