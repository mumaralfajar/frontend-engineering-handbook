// File: test/sw-bridge.test.ts
import { describe, expect, it } from 'vitest';
import { purgeLegacyServiceWorkerCaches } from '../src/sw-bridge.ts';

describe('Latihan 4 — Pembersihan Service Worker Legacy yang Membekukan index.html', () => {
  it('meng-unregister SW lama dan hanya menghapus cache legacy', async () => {
    const res = await purgeLegacyServiceWorkerCaches({
      cacheNames: ['legacy-v1-html', 'antrerapi-assets-v1'],
      unregisterAll: async () => 1,
      deleteCache: async () => true,
    });

    expect(res).toEqual({
      unregistered: 1,
      deletedCaches: ['legacy-v1-html'],
    });
  });
});
