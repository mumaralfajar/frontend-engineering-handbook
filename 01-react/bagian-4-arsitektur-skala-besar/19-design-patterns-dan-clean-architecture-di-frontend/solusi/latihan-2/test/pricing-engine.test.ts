// File: test/pricing-engine.test.ts
import { describe, expect, it } from 'vitest';
import { createPricingEngine } from '../src/pricing-engine.ts';

describe('Latihan 2 · createPricingEngine', () => {
  it('menghitung tarif sesuai strategi dan menolak non-integer', () => {
    const engine = createPricingEngine();
    expect(engine.compute('regular', 150000)).toBe(150000);
    expect(engine.compute('vip', 150000)).toBe(120000);
    expect(engine.compute('promo', 150000)).toBe(120000);
    expect(() => engine.compute('regular', 150.5)).toThrow();
  });
});
