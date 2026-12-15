// File: test/legacy-gssp-discount.test.ts
import { describe, expect, it } from 'vitest';
import { applyMemberDiscountIdr } from '../src/legacy-gssp-discount';

describe('Latihan 4 — Jembatan Legacy getServerSideProps', () => {
  it('menghitung diskon member integer tanpa float', () => {
    expect(applyMemberDiscountIdr(100000, true)).toBe(90000);
    expect(applyMemberDiscountIdr(100000, false)).toBe(100000);
  });
});
