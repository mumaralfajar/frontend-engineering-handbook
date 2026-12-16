// File: test/sw-update-policy.test.ts
import { describe, expect, it } from 'vitest';
import { shouldPromptReload } from '../src/sw-update-policy.js';

describe('Latihan 4 · SwUpdate Reload Policy', () => {
  it('menunda reload saat user sedang mengisi form transaksi aktif', () => {
    expect(shouldPromptReload('VERSION_READY', false)).toBe(true);
    expect(shouldPromptReload('VERSION_READY', true)).toBe(false);
    expect(shouldPromptReload('VERSION_DETECTED', false)).toBe(false);
  });
});
