// File: test/shared-semver.test.ts
import { describe, expect, it } from 'vitest';
import { isCompatibleSharedDep } from '../src/shared-semver.js';

describe('Latihan 2 · Shared Dependency Semver', () => {
  it('menerima versi mayor sama (22.x) dan menolak beda mayor', () => {
    expect(isCompatibleSharedDep('22.3.3', '22.1.0')).toBe(true);
    expect(isCompatibleSharedDep('22.3.3', '21.0.0')).toBe(false);
  });
});
