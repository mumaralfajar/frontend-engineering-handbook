// File: test/ledger-metrics.test.ts
import { describe, expect, it } from 'vitest';
import { createLedgerMetrics } from '../src/ledger-metrics';

describe('Latihan 1 — State Turunan computed()', () => {
  it('menghitung count dan totalIdr secara reaktif', () => {
    const m = createLedgerMetrics([100000, 250000]);
    expect(m.count()).toBe(2);
    expect(m.totalIdr()).toBe(350000);
    m.amounts.update((list) => [...list, 50000]);
    expect(m.totalIdr()).toBe(400000);
  });
});
