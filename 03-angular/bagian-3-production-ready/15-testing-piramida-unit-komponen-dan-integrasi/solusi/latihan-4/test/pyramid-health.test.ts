// File: test/pyramid-health.test.ts
import { describe, expect, it } from 'vitest';
import { evaluateTestingPyramidHealth } from '../src/pyramid-health.js';

describe('Latihan 4 · Testing Trophy Health', () => {
  it('menolak konfigurasi ice-cream cone yang didominasi E2E (> 20%)', () => {
    expect(
      evaluateTestingPyramidHealth({ unit: 30, integration: 50, e2e: 10 })
    ).toBe(true);
    expect(
      evaluateTestingPyramidHealth({ unit: 5, integration: 5, e2e: 40 })
    ).toBe(false);
  });
});
