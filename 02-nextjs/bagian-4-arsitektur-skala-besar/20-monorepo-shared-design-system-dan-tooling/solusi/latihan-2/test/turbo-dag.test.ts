// File: test/turbo-dag.test.ts
import { describe, expect, it } from 'vitest';
import { sortTurboBuildOrder } from '../src/turbo-dag';

describe('Latihan 2 — Urutan Build DAG Turborepo', () => {
  it('membangun contracts sebelum ui dan storefront', () => {
    const order = sortTurboBuildOrder({
      storefront: ['ui', 'contracts'],
      ui: ['contracts'],
      contracts: [],
    });
    expect(order.indexOf('contracts')).toBeLessThan(order.indexOf('ui'));
    expect(order.indexOf('ui')).toBeLessThan(order.indexOf('storefront'));
  });
});
