// File: test/optional-resolver.test.ts
import { describe, expect, it } from 'vitest';
import { resolveOptionalValue } from '../src/optional-resolver';

describe('Latihan 3 — Pencari Hierarki Injector Opsional', () => {
  it('mengembalikan fallback saat lookup menghasilkan null', () => {
    expect(resolveOptionalValue(() => null, 'DEFAULT')).toBe('DEFAULT');
    expect(resolveOptionalValue(() => 'CUSTOM', 'DEFAULT')).toBe('CUSTOM');
  });
});
