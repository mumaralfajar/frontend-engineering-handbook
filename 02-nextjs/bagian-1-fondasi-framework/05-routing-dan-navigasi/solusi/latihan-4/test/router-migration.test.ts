// File: test/router-migration.test.ts
import { describe, expect, it } from 'vitest';
import { mapPagesRouterImportToAppRouter } from '../src/router-migration.ts';

describe('Latihan 4 — Migrasi next/router ke next/navigation', () => {
  it('mengubah import next/router Pages Router menjadi next/navigation App Router', () => {
    expect(mapPagesRouterImportToAppRouter('next/router')).toBe('next/navigation');
  });
});
