// File: test/cross-tab-auth.test.ts
import { describe, expect, it } from 'vitest';
import { parseCrossTabAuthMessage } from '../src/cross-tab-auth.js';

describe('Latihan 3 · Cross-Tab Auth Event', () => {
  it('menerima LOGOUT/SESSION_REFRESHED valid dan mengabaikan payload asing', () => {
    expect(
      parseCrossTabAuthMessage({ type: 'LOGOUT', issuedAt: 1700000000 })
    ).toEqual({ type: 'LOGOUT', issuedAt: 1700000000 });
    expect(parseCrossTabAuthMessage({ type: 'UNKNOWN', issuedAt: 1 })).toBeNull();
  });
});
