// File: test/transpile-check.test.ts
import { describe, expect, it } from 'vitest';
import { findMissingTranspilePackages } from '../src/transpile-check';

describe('Latihan 1 — Validator transpilePackages', () => {
  it('mendeteksi paket internal yang belum didaftarkan di transpilePackages', () => {
    expect(
      findMissingTranspilePackages(['@nusamarket/ui', '@nusamarket/contracts'], ['@nusamarket/ui']),
    ).toEqual(['@nusamarket/contracts']);
  });
});
