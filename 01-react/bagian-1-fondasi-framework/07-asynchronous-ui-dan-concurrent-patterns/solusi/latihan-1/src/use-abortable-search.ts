// File: src/use-abortable-search.ts
import { useEffect, useState } from 'react';

export function useAbortableSearch<T>(
  query: string,
  fetcher: (query: string, signal: AbortSignal) => Promise<readonly T[]>,
) {
  const [results, setResults] = useState<readonly T[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);

    fetcher(query, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setResults(items);
          setIsLoading(false);
        }
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        setIsLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [query, fetcher]);

  return { results, isLoading };
}
