// File: test/rum-batcher.test.ts
import { describe, expect, it } from 'vitest';
import { createRumBatcher, evaluateWebVital } from '../src/rum-batcher.ts';

describe('Latihan 4 · RUM Core Web Vitals & Batcher', () => {
  it('menilai LCP/INP/CLS sesuai threshold resmi dan mengosongkan antrean saat flush', () => {
    expect(evaluateWebVital('LCP', 2400)).toBe('good');
    expect(evaluateWebVital('INP', 250)).toBe('needs-improvement');
    expect(evaluateWebVital('CLS', 0.3)).toBe('poor');

    const batcher = createRumBatcher<{ metric: string; value: number }>();
    batcher.record({ metric: 'LCP', value: 2400 });
    batcher.record({ metric: 'INP', value: 180 });
    expect(batcher.flush()).toHaveLength(2);
    expect(batcher.flush()).toHaveLength(0);
  });
});
