// File: test/zone-config-check.test.ts
import { describe, expect, it } from 'vitest';
import { findZonesMissingAssetPrefix } from '../src/zone-config-check';

describe('Latihan 1 — Validator assetPrefix Multi-Zones', () => {
  it('menandai zone sekunder tanpa assetPrefix', () => {
    expect(
      findZonesMissingAssetPrefix([
        { name: 'storefront', isPrimary: true },
        { name: 'editorial', isPrimary: false, assetPrefix: '/editorial-static' },
        { name: 'checkout', isPrimary: false },
      ]),
    ).toEqual(['checkout']);
  });
});
