// File: test/after-scheduler.test.ts
import { describe, expect, it, vi } from 'vitest';
import { runAfterResponse } from '../src/after-scheduler.ts';

describe('Latihan 2 — Tugas Pasca-Response (after)', () => {
  it('menunda eksekusi tugas analitik sampai response selesai dikirim', () => {
    const queue: Array<() => void> = [];
    const track = vi.fn();
    runAfterResponse(queue, track);
    expect(track).not.toHaveBeenCalled();
    queue.forEach((fn) => fn());
    expect(track).toHaveBeenCalledTimes(1);
  });
});
