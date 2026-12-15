// File: test/chunk-guard.test.ts
import { describe, expect, it, vi } from 'vitest';
import { recoverChunkLoadOnce } from '../src/chunk-guard.ts';

describe('Latihan 2 — ChunkLoadError Single-Reload Guard', () => {
  it('hanya memanggil reloadPage satu kali per sesi ketika chunk gagal dimuat', () => {
    let reloaded = false;
    const reloadPage = vi.fn();

    const first = recoverChunkLoadOnce({
      errorMessage: 'Failed to fetch dynamically imported module: /assets/Queue-123.js',
      hasReloaded: () => reloaded,
      markReloaded: () => {
        reloaded = true;
      },
      reloadPage,
    });
    const second = recoverChunkLoadOnce({
      errorMessage: 'ChunkLoadError: Loading chunk 42 failed.',
      hasReloaded: () => reloaded,
      markReloaded: () => {
        reloaded = true;
      },
      reloadPage,
    });

    expect(first).toBe(true);
    expect(second).toBe(false);
    expect(reloadPage).toHaveBeenCalledTimes(1);
  });
});
