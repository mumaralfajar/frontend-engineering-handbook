// File: test/manifest-validator.test.ts
import { describe, expect, it } from 'vitest';
import { validateWebManifest } from '../src/manifest-validator';

describe('Latihan 3 — Validator Web App Manifest', () => {
  it('meloloskan manifest PWA lengkap dan melaporkan error jika kurang', () => {
    expect(
      validateWebManifest({
        name: 'NusaMarket',
        start_url: '/',
        display: 'standalone',
        icons: [{ src: '/icons/192.png', sizes: '192x192' }],
      })
    ).toEqual([]);

    expect(validateWebManifest({ name: '' }).length).toBeGreaterThanOrEqual(4);
  });
});
