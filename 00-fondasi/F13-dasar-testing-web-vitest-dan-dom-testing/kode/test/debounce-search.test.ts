// File: test/debounce-search.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDebouncedSearch } from '../src/debounce-search.ts';

describe('createDebouncedSearch (Vitest fake timers + AbortController)', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('menahan request selama jeda debounce dan hanya mengeksekusi query terakhir', async () => {
    vi.useFakeTimers();

    const searchFn = vi.fn(async (query: string) => [`hasil:${query}`]);
    const onResult = vi.fn();
    const debouncer = createDebouncedSearch({ delayMs: 300, searchFn, onResult });

    debouncer.trigger('ko');
    await vi.advanceTimersByTimeAsync(200);
    expect(searchFn).not.toHaveBeenCalled();

    debouncer.trigger('kopi gayo');
    await vi.advanceTimersByTimeAsync(299);
    expect(searchFn).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(searchFn).toHaveBeenCalledTimes(1);
    expect(searchFn.mock.calls[0]?.[0]).toBe('kopi gayo');
    expect(onResult).toHaveBeenCalledWith(['hasil:kopi gayo']);

    debouncer.dispose();
  });

  it('membatalkan AbortSignal permintaan in-flight ketika input baru diketik atau dispose() dipanggil', async () => {
    vi.useFakeTimers();

    const capturedSignals: AbortSignal[] = [];
    const searchFn = vi.fn(
      (_query: string, signal: AbortSignal) =>
        new Promise<string[]>((_resolve, reject) => {
          capturedSignals.push(signal);
          signal.addEventListener('abort', () => {
            reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
          });
        }),
    );

    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onError = vi.fn();
    const debouncer = createDebouncedSearch({
      delayMs: 100,
      searchFn,
      onResult: vi.fn(),
      onError,
    });

    debouncer.trigger('lama');
    await vi.advanceTimersByTimeAsync(100);
    expect(capturedSignals[0]?.aborted).toBe(false);

    debouncer.trigger('baru');
    expect(capturedSignals[0]?.aborted).toBe(true);
    expect(onError).not.toHaveBeenCalled();
    expect(consoleSpy).not.toHaveBeenCalled();

    debouncer.dispose();
  });
});
