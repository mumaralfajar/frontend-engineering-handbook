// File: src/debounce-search.ts
export interface DebouncedSearchOptions<TResult> {
  readonly delayMs?: number;
  readonly searchFn: (query: string, signal: AbortSignal) => Promise<TResult>;
  readonly onResult: (result: TResult) => void;
  readonly onError?: (err: unknown) => void;
}

export function createDebouncedSearch<TResult>({
  delayMs = 250,
  searchFn,
  onResult,
  onError,
}: DebouncedSearchOptions<TResult>) {
  if (!Number.isFinite(delayMs) || delayMs < 0) {
    throw new RangeError('delayMs wajib angka >= 0.');
  }

  let timerId: ReturnType<typeof setTimeout> | null = null;
  let activeController: AbortController | null = null;
  let disposed = false;

  return {
    trigger(query: string): void {
      if (disposed) return;
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
      if (activeController !== null) {
        activeController.abort(new DOMException('Digantikan query terbaru', 'AbortError'));
        activeController = null;
      }

      const trimmed = query.trim();
      if (trimmed.length === 0) return;

      timerId = setTimeout(async () => {
        timerId = null;
        if (disposed) return;
        const controller = new AbortController();
        activeController = controller;
        try {
          const result = await searchFn(trimmed, controller.signal);
          if (!controller.signal.aborted && !disposed) {
            onResult(result);
          }
        } catch (err) {
          if (controller.signal.aborted || disposed) {
            return;
          }
          onError?.(err);
        } finally {
          if (activeController === controller) {
            activeController = null;
          }
        }
      }, delayMs);
    },
    dispose(): void {
      disposed = true;
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
      if (activeController !== null) {
        activeController.abort(new DOMException('Komponen dibersihkan', 'AbortError'));
        activeController = null;
      }
    },
  };
}
