// File: test/barrel-audit.test.ts
import { describe, expect, it } from 'vitest';
import { hasWildcardReexport } from '../src/barrel-audit';

describe('Latihan 3 — Audit Barrel File', () => {
  it('menandai export * dan menerima named export eksplisit', () => {
    expect(hasWildcardReexport("export * from './dal';")).toBe(true);
    expect(hasWildcardReexport("export { formatIdr } from './model';")).toBe(false);
  });
});
