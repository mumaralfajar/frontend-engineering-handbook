// File: test/strangler-target.test.ts
import { describe, expect, it } from 'vitest';
import { resolveStranglerTarget } from '../src/strangler-target.js';

describe('Latihan 3 · Strangler Fig Target', () => {
  it('hanya mengarahkan ke MODERN_NG jika rute dan cabang canary cocok', () => {
    expect(
      resolveStranglerTarget('/cif/search', ['/cif'], ['JKT-01'], 'JKT-01')
    ).toBe('MODERN_NG');
    expect(
      resolveStranglerTarget('/cif/search', ['/cif'], ['JKT-01'], 'SBY-02')
    ).toBe('LEGACY');
  });
});
