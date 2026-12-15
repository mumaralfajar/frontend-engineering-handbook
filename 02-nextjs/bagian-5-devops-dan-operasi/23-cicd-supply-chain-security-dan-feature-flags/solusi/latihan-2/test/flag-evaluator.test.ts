// File: test/flag-evaluator.test.ts
import { describe, expect, it } from 'vitest';
import { evaluateFlag } from '../src/flag-evaluator';

describe('Latihan 2 — Evaluator OpenFeature Deterministik', () => {
  it('selalu menghasilkan nilai yang sama untuk targetingKey yang sama', () => {
    const rule = { rolloutPercentage: 30, allowTenants: ['vip-id'] };
    const a = evaluateFlag('checkout-v2', { targetingKey: 'usr-101' }, rule);
    const b = evaluateFlag('checkout-v2', { targetingKey: 'usr-101' }, rule);
    expect(a).toBe(b);
    expect(
      evaluateFlag(
        'checkout-v2',
        { targetingKey: 'usr-999', tenantId: 'vip-id' },
        { rolloutPercentage: 0, allowTenants: ['vip-id'] }
      )
    ).toBe(true);
  });
});
