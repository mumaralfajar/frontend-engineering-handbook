// File: test/use-abortable-search.test.tsx
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useAbortableSearch } from '../src/use-abortable-search.ts';

afterEach(() => {
  cleanup();
});

function SearchView({
  query,
  fetcher,
}: {
  query: string;
  fetcher: (q: string, signal: AbortSignal) => Promise<readonly string[]>;
}) {
  const { results } = useAbortableSearch(query, fetcher);
  return <p data-testid="out">{results.join(',')}</p>;
}

describe('Latihan 1 · useAbortableSearch', () => {
  it('mencegah race condition out-of-order dengan AbortController', async () => {
    const pending: Record<string, { signal: AbortSignal; resolve: (v: string[]) => void }> = {};
    const fetcher = (q: string, signal: AbortSignal) =>
      new Promise<readonly string[]>((resolve) => {
        pending[q] = { signal, resolve };
      });

    const { rerender } = render(<SearchView query="a" fetcher={fetcher} />);
    rerender(<SearchView query="ab" fetcher={fetcher} />);

    expect(pending['a']?.signal.aborted).toBe(true);
    expect(pending['ab']?.signal.aborted).toBe(false);

    pending['ab']?.resolve(['Hasil AB']);
    pending['a']?.resolve(['Hasil A Lama']);

    await waitFor(() => {
      expect(screen.getByTestId('out').textContent).toBe('Hasil AB');
    });
  });
});
