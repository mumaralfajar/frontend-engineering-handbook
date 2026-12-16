// File: test/grid-query.test.ts
import { describe, expect, it } from 'vitest';
import { queryGridPage } from '../src/grid-query';

describe('M28 Latihan 3 · Query Pagination & Sorting Grid', () => {
  it('mengurutkan dan memotong halaman data grid secara deterministik', () => {
    const data = [
      { id: 'A', amount: 100 },
      { id: 'B', amount: 300 },
      { id: 'C', amount: 200 },
    ];
    expect(queryGridPage(data, 'desc', 1, 2).map((d) => d.id)).toEqual(['B', 'C']);
    expect(queryGridPage(data, 'desc', 2, 2).map((d) => d.id)).toEqual(['A']);
  });
});
