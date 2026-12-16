// File: test/branch-filter.test.ts
import { describe, expect, it } from 'vitest';
import { createBranchFilterModel } from '../src/branch-filter.js';

describe('Latihan 1 · BranchFilterModel', () => {
  it('menyimpan histori pemilihan cabang secara immutable dan mendukung reset', () => {
    const model = createBranchFilterModel();
    expect(model.getSnapshot().branch).toBe('ALL');
    model.select('JKT-01');
    model.select('BDG-03');
    expect(model.getSnapshot().branch).toBe('BDG-03');
    model.reset();
    expect(model.getSnapshot()).toEqual({
      branch: 'ALL',
      history: ['ALL', 'JKT-01', 'BDG-03', 'ALL'],
    });
  });
});
