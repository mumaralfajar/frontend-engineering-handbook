// File: test/server-client-guard.test.ts
import { describe, expect, it } from 'vitest';
import { hasClientToDalLeak } from '../src/server-client-guard';

describe('Latihan 2 — Guard Server/Client Boundary', () => {
  it('menangkap import server/dal dari berkas use client', () => {
    expect(hasClientToDalLeak("'use client';\nimport { a } from '../../server/dal/x';")).toBe(true);
    expect(hasClientToDalLeak("import { a } from '../../server/dal/x';")).toBe(false);
  });
});
