// File: test/legacy-tarball-audit.test.ts
import { describe, expect, it } from 'vitest';
import { findLegacyTarballOrLinkDeps } from '../src/legacy-tarball-audit';

describe('Latihan 4 — Jembatan Legacy Tarball & Link', () => {
  it('menandai dependensi tarball/link dan menerima workspace:*', () => {
    expect(
      findLegacyTarballOrLinkDeps({
        '@nusamarket/ui': 'file:../ui.tgz',
        '@nusamarket/contracts': 'workspace:*',
      }),
    ).toEqual(['@nusamarket/ui']);
  });
});
