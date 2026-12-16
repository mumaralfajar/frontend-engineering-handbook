// File: test/entrypoint-guard.test.ts
import { describe, expect, it } from 'vitest';
import { isPublicEntrypointImport } from '../src/entrypoint-guard.js';

describe('Latihan 3 · Public Entrypoint Guard', () => {
  it('menerima alias @fincore/* dan menolak deep-import internal', () => {
    expect(isPublicEntrypointImport('@fincore/shared-ui')).toBe(true);
    expect(isPublicEntrypointImport('@fincore/transfer/internal/repo')).toBe(false);
    expect(isPublicEntrypointImport('../../../cif/data-access/cif')).toBe(false);
  });
});
