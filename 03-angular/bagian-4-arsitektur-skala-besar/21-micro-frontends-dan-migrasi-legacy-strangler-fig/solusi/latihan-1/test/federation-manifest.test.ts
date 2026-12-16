// File: test/federation-manifest.test.ts
import { describe, expect, it } from 'vitest';
import { resolveFederationRemote } from '../src/federation-manifest.js';

describe('Latihan 1 · Native Federation Manifest', () => {
  it('menerima URL HTTPS valid dan menolak remote tak dikenal/non-HTTPS', () => {
    const manifest = {
      cif: 'https://cdn.fincore.internal/cif/remoteEntry.json',
      insecure: 'http://cdn.local/bad.json',
    };
    expect(resolveFederationRemote(manifest, 'cif')).toContain('remoteEntry.json');
    expect(resolveFederationRemote(manifest, 'insecure')).toBeNull();
    expect(resolveFederationRemote(manifest, 'unknown')).toBeNull();
  });
});
