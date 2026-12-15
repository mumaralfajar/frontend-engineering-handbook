// File: test/bundle-budget.test.ts
import { describe, expect, it } from 'vitest';
import { findBudgetViolations } from '../src/bundle-budget';

describe('Latihan 4 — Penjaga Anggaran Ukuran Rute', () => {
  it('melaporkan hanya rute yang melewati batas KB', () => {
    expect(
      findBudgetViolations(
        [
          { path: '/', sizeKb: 95 },
          { path: '/checkout', sizeKb: 240 },
        ],
        180
      )
    ).toEqual(['/checkout exceeds 180KB (240KB)']);
  });
});
