// File: test/storage-state.test.ts
import { describe, expect, it } from 'vitest';
import { buildAuthStorageState } from '../src/storage-state.ts';

describe('Latihan 2 · buildAuthStorageState', () => {
  it('membangun JSON storageState valid dan menolak origin tidak valid', () => {
    const state = buildAuthStorageState({
      origin: 'http://127.0.0.1:4173',
      tenantSlug: 'salon-melati',
      role: 'STAFF',
    });
    expect(state.origins[0]?.localStorage[0]?.value).toBe('salon-melati:STAFF');
    expect(() =>
      buildAuthStorageState({ origin: 'localhost', tenantSlug: 'x', role: 'STAFF' }),
    ).toThrow();
  });
});
