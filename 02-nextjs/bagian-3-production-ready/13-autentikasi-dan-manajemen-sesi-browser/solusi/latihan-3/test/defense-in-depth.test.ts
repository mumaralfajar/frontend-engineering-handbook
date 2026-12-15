// File: test/defense-in-depth.test.ts
import { describe, expect, it } from 'vitest';
import { assertVerifiedRole, shouldOptimisticallyRedirect } from '../src/defense-in-depth';

describe('Latihan 3 — Defense-in-Depth Auth', () => {
  it('mengarahkan /account tanpa cookie dan memverifikasi role di DAL', () => {
    expect(shouldOptimisticallyRedirect('/account/orders', false)).toBe(true);
    expect(shouldOptimisticallyRedirect('/products', false)).toBe(false);
    expect(() => assertVerifiedRole(null, 'CUSTOMER')).toThrow(/FORBIDDEN/);
  });
});
