// File: test/token-contract.test.ts
import { describe, expect, it } from 'vitest';
import { validateSharedDesignTokens } from '../src/token-contract.js';

describe('Latihan 3 · Shared Design Token Contract', () => {
  it('mewajibkan seluruh token semantik berisi hex 6 digit', () => {
    expect(
      validateSharedDesignTokens({
        colorPrimary: '#0b4f6c',
        colorSuccess: '#166534',
        colorWarning: '#92400e',
        colorDanger: '#991b1b',
      })
    ).toBe(true);
    expect(validateSharedDesignTokens({ colorPrimary: '#0b4f6c' })).toBe(false);
  });
});
