// File: test/mask-nik.test.ts
import { describe, expect, it } from 'vitest';
import { maskNik } from '../src/mask-nik';

describe('Latihan 1 — Masking NIK UU PDP', () => {
  it('menyembunyikan 8 digit tengah NIK 16 digit', () => {
    expect(maskNik('3171000000000001')).toBe('3171********0001');
  });
});
