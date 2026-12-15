// File: test/event-batcher.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEventBatcher } from '../src/event-batcher.ts';

afterEach(() => {
  vi.useRealTimers();
});

describe('Latihan 2 · createEventBatcher', () => {
  it('menggabungkan 10 event masuk menjadi 1 batch setelah 150ms', () => {
    vi.useFakeTimers();
    const batches: Array<readonly number[]> = [];
    const batcher = createEventBatcher<number>(150, (items) => batches.push(items));

    for (let i = 1; i <= 10; i += 1) {
      batcher.enqueue(i);
    }
    expect(batches).toHaveLength(0);

    vi.advanceTimersByTime(150);
    expect(batches).toHaveLength(1);
    expect(batches[0]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

    // dispose() membatalkan flush terjadwal berikutnya
    batcher.enqueue(99);
    batcher.dispose();
    vi.advanceTimersByTime(200);
    expect(batches).toHaveLength(1);
  });
});
