// File: test/draft-guard.test.ts
import { describe, expect, it } from 'vitest';
import { confirmLeaveWithDraft } from '../src/draft-guard';

describe('Latihan 2 — Guard Draft Belum Tersimpan', () => {
  it('langsung lolos jika bersih dan memakai confirmFn jika ada draft', () => {
    expect(confirmLeaveWithDraft(false, () => false)).toBe(true);
    expect(confirmLeaveWithDraft(true, () => false)).toBe(false);
    expect(confirmLeaveWithDraft(true, () => true)).toBe(true);
  });
});
