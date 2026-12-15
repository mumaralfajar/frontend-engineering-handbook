// File: src/use-queue-pagination.ts
import { useState } from 'react';

export function useQueuePagination(totalPages: number) {
  const [page, setPage] = useState(1);

  return {
    page,
    nextPage: () => setPage((p) => Math.min(totalPages, p + 1)),
    prevPage: () => setPage((p) => Math.max(1, p - 1)),
    reset: () => setPage(1),
  };
}
