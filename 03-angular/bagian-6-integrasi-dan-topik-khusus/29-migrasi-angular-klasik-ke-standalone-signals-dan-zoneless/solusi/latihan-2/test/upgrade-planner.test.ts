// File: test/upgrade-planner.test.ts
import { describe, expect, it } from 'vitest';
import { planUpgradePath } from '../src/upgrade-planner';

describe('M29 Latihan 2 · Peta Upgrade Bertahap', () => {
  it('menghasilkan hop versi mayor berurutan menuju Angular 22', () => {
    expect(planUpgradePath(18, 22)).toEqual([19, 20, 21, 22]);
    expect(planUpgradePath(22, 22)).toEqual([]);
  });
});
