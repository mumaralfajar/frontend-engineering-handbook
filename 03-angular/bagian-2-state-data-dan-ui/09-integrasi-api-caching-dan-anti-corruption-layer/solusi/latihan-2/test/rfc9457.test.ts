// File: test/rfc9457.test.ts
import { describe, expect, it } from 'vitest';
import { normalizeProblemDetails } from '../src/rfc9457.js';

describe('Latihan 2 · RFC 9457 Problem Details', () => {
  it('mempertahankan field RFC 9457 valid dan memberi fallback untuk teks mentah', () => {
    expect(
      normalizeProblemDetails(422, {
        type: 'https://fincore.internal/limit',
        title: 'Limit Terlampaui',
        status: 422,
        detail: 'Batas harian terlewati.',
      }).title
    ).toBe('Limit Terlampaui');

    expect(normalizeProblemDetails(502, 'Bad Gateway')).toEqual({
      type: 'about:blank',
      title: 'HTTP 502',
      status: 502,
      detail: 'Payload error bukan JSON RFC 9457.',
    });
  });
});
