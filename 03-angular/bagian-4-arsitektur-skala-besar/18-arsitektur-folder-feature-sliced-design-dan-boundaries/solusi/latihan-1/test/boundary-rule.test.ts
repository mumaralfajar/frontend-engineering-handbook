// File: test/boundary-rule.test.ts
import { describe, expect, it } from 'vitest';
import { isAllowedBoundaryImport } from '../src/boundary-rule.js';

describe('Latihan 1 · Nx Boundary Rule', () => {
  it('melarang util/ui mengimpor feature atau data-access', () => {
    expect(isAllowedBoundaryImport('feature', 'data-access')).toBe(true);
    expect(isAllowedBoundaryImport('ui', 'util')).toBe(true);
    expect(isAllowedBoundaryImport('util', 'ui')).toBe(false);
    expect(isAllowedBoundaryImport('ui', 'data-access')).toBe(false);
  });
});
