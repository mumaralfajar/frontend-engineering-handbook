// File: test/cwv-gate.test.ts
import { describe, expect, it } from 'vitest';
import { rateWebVitals } from '../src/cwv-gate';

describe('Latihan 2 — Gerbang Core Web Vitals', () => {
  it('memberi peringkat good, needs-improvement, dan poor sesuai ambang', () => {
    expect(rateWebVitals(1900, 150, 0.05)).toEqual({
      lcp: 'good',
      inp: 'good',
      cls: 'good',
    });
    expect(rateWebVitals(4500, 300, 0.3)).toEqual({
      lcp: 'poor',
      inp: 'needs-improvement',
      cls: 'poor',
    });
  });
});
