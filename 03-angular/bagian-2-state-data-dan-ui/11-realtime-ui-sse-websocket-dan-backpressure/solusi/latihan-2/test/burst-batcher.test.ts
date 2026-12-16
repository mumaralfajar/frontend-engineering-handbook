// File: test/burst-batcher.test.ts
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { batchBurstStream } from '../src/burst-batcher.js';

describe('Latihan 2 · Burst Batcher bufferTime', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('menggabungkan 20 event dalam 100ms menjadi tepat 1 batch', () => {
    const src$ = new Subject<number>();
    const batches: number[][] = [];
    const sub = batchBurstStream(src$, 100).subscribe((b) => batches.push(b));

    for (let i = 1; i <= 20; i++) src$.next(i);
    expect(batches).toHaveLength(0);

    vi.advanceTimersByTime(100);
    expect(batches).toHaveLength(1);
    expect(batches[0]).toHaveLength(20);
    sub.unsubscribe();
  });
});
