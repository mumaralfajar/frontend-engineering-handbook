// File: test/legacy-error-mapper.test.ts
import { describe, expect, it } from 'vitest';
import { mapLegacyErrorStatusToAppRouterFile } from '../src/legacy-error-mapper';

describe('Latihan 4 — Jembatan Legacy _error.tsx', () => {
  it('memetakan 404, segment error, dan root layout failure', () => {
    expect(mapLegacyErrorStatusToAppRouterFile(404)).toBe('not-found.tsx');
    expect(mapLegacyErrorStatusToAppRouterFile(500)).toBe('error.tsx');
    expect(mapLegacyErrorStatusToAppRouterFile(500, true)).toBe('global-error.tsx');
  });
});
