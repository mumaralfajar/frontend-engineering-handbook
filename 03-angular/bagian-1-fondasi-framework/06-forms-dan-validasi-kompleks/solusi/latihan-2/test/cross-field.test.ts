// File: test/cross-field.test.ts
import { describe, expect, it } from 'vitest';
import { validateDifferentAccounts } from '../src/cross-field';

describe('Latihan 2 — Cross-Field Validator Rekening', () => {
  it('menolak jika rekening sumber dan tujuan sama', () => {
    expect(validateDifferentAccounts('101-01', '101-01')).toEqual({
      sameAccount: true,
    });
    expect(validateDifferentAccounts('101-01', '101-02')).toBeNull();
  });
});
