// File: test/filter-accounts.test.ts
import { describe, expect, it } from 'vitest';
import { filterAccounts } from '../src/filter-accounts';

describe('Latihan 1 — Penyaring Daftar Rekening', () => {
  it('menyaring berdasarkan status ACTIVE/FROZEN', () => {
    const list = [
      { cif: 'C1', status: 'ACTIVE' as const },
      { cif: 'C2', status: 'FROZEN' as const },
    ];
    expect(filterAccounts(list, 'ALL')).toHaveLength(2);
    expect(filterAccounts(list, 'FROZEN')).toEqual([{ cif: 'C2', status: 'FROZEN' }]);
  });
});
