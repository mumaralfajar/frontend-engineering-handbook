// File: test/theme-resolver.test.ts
import { describe, expect, it } from 'vitest';
import { resolveInitialTheme } from '../src/theme-resolver';

describe('Latihan 2 — Resolver Tema Bebas FOUC', () => {
  it('memprioritaskan stored valid dan jatuh ke prefers-color-scheme saat korup', () => {
    expect(resolveInitialTheme('dark', false)).toBe('dark');
    expect(resolveInitialTheme('korup', true)).toBe('dark');
    expect(resolveInitialTheme(null, false)).toBe('light');
  });
});
