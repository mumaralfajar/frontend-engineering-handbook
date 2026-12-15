// File: test/action-validator.test.ts
import { describe, expect, it } from 'vitest';
import { validateCartFormData } from '../src/action-validator.ts';

describe('Latihan 1 — Validasi Server Action dengan Zod 4', () => {
  it('menerima FormData sah dan menolak quantity > 10', () => {
    const ok = new FormData();
    ok.set('productId', 'NM-101');
    ok.set('quantity', '2');
    expect(validateCartFormData(ok).success).toBe(true);

    const bad = new FormData();
    bad.set('productId', 'NM-101');
    bad.set('quantity', '99');
    expect(validateCartFormData(bad).success).toBe(false);
  });
});
