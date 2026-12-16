// File: test/esbuild-plugin-contract.test.ts
import { describe, expect, it } from 'vitest';
import { validateEsbuildPluginContract } from '../src/esbuild-plugin-contract';

describe('M30 Latihan 2 · Kontrak Plugin esbuild', () => {
  it('menerima plugin dengan nama kebab-case dan fungsi setup', () => {
    expect(
      validateEsbuildPluginContract({ name: 'fincore-banner', setup: () => {} })
    ).toBe(true);
    expect(
      validateEsbuildPluginContract({ name: 'Invalid Name', setup: null })
    ).toBe(false);
  });
});
