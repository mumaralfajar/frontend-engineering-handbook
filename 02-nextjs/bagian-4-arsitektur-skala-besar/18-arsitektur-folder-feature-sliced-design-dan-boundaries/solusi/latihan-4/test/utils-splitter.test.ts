// File: test/utils-splitter.test.ts
import { describe, expect, it } from 'vitest';
import { classifyLegacyUtilSymbol } from '../src/utils-splitter';

describe('Latihan 4 — Jembatan Legacy utils/', () => {
  it('memisahkan helper campuran ke lapisan boundary yang benar', () => {
    expect(classifyLegacyUtilSymbol('cookies-or-db')).toBe('src/server/dal');
    expect(classifyLegacyUtilSymbol('pure-domain')).toBe('src/entities');
    expect(classifyLegacyUtilSymbol('window-dom')).toBe('src/features');
  });
});
