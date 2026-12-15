// File: test/ref-cleanup-bridge.test.ts
import { describe, expect, it, vi } from 'vitest';
import { bindImperativeWidget } from '../src/ref-cleanup-bridge.ts';

describe('Latihan 4 — Migrasi Wrapper Class componentDidUpdate ke Ref Cleanup React 19', () => {
  it('memanggil destroy() secara otomatis saat callback cleanup ref dieksekusi', () => {
    const destroy = vi.fn();
    const refCb = bindImperativeWidget(() => ({ destroy }));
    const fakeEl = {} as HTMLElement;

    const cleanup = refCb(fakeEl);
    expect(typeof cleanup).toBe('function');
    cleanup?.();
    expect(destroy).toHaveBeenCalledTimes(1);
  });
});
