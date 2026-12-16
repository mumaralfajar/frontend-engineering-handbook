// File: test/rum-vitals.test.ts
import { describe, expect, it } from 'vitest';
import { formatWebVitalMetric } from '../src/rum-vitals.js';

describe('Latihan 4 · RUM Web Vitals Formatter', () => {
  it('menghapus query string dari route agar bebas PII', () => {
    expect(formatWebVitalMetric('INP', 84.1234, '/cif?nik=3171000000000001')).toEqual({
      serviceName: 'fincore-portal',
      metric: 'INP',
      value: 84.123,
      route: '/cif',
    });
  });
});
