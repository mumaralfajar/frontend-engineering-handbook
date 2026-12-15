// File: test/use-queue-pagination.test.tsx
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useQueuePagination } from '../src/use-queue-pagination.ts';

describe('Latihan 2 · useQueuePagination', () => {
  it('menjaga batas halaman 1..totalPages dan mendukung reset', () => {
    const { result } = renderHook(() => useQueuePagination(3));

    expect(result.current.page).toBe(1);
    act(() => result.current.prevPage());
    expect(result.current.page).toBe(1);

    act(() => result.current.nextPage());
    act(() => result.current.nextPage());
    act(() => result.current.nextPage());
    expect(result.current.page).toBe(3);

    act(() => result.current.reset());
    expect(result.current.page).toBe(1);
  });
});
