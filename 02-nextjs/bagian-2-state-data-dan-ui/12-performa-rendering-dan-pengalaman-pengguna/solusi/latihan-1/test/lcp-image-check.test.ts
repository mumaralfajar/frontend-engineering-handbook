// File: test/lcp-image-check.test.ts
import { describe, expect, it } from 'vitest';
import { validateLcpImageConfig } from '../src/lcp-image-check';

describe('Latihan 1 — Validator Gambar LCP', () => {
  it('menerima konfigurasi hero LCP lengkap dan menolak tanpa priority', () => {
    expect(
      validateLcpImageConfig({
        width: 1200,
        height: 630,
        sizes: '(max-width: 768px) 100vw, 1200px',
        priority: true,
      }),
    ).toBe(true);
    expect(
      validateLcpImageConfig({ width: 1200, height: 630, sizes: '100vw', priority: false }),
    ).toBe(false);
  });
});
