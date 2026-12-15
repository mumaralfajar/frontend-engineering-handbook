// File: test/token-vault.test.ts
import { afterEach, describe, expect, it } from 'vitest';
import { createTokenVault } from '../src/token-vault.ts';

afterEach(() => {
  localStorage.clear();
});

describe('Latihan 3 · createTokenVault', () => {
  it('menerapkan skew buffer 30 detik dan tidak pernah menulis ke localStorage', () => {
    const vault = createTokenVault(30_000);
    vault.setToken('tok-abc', 120, 1_000_000);

    expect(vault.getValidToken(1_050_000)).toBe('tok-abc');
    expect(vault.getValidToken(1_090_000)).toBeNull();
    expect(localStorage.length).toBe(0);
  });
});
