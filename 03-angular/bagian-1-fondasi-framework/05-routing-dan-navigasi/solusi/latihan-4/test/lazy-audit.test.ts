// File: test/lazy-audit.test.ts
import { describe, expect, it } from 'vitest';
import { auditLazyRoutes } from '../src/lazy-audit';

describe('Latihan 4 — Audit Lazy Loading Rute', () => {
  it('melaporkan rute fitur yang tidak lazy-loaded', () => {
    expect(
      auditLazyRoutes([
        { path: '', redirectTo: 'cif' },
        { path: 'cif', loadComponent: () => Promise.resolve({}) },
        { path: 'eager-page' },
      ])
    ).toEqual(['eager-page']);
  });
});
