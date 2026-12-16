// File: test/build-once.test.ts
import { describe, expect, it } from 'vitest';
import { isBuildOnceCompliant } from '../src/build-once.js';

describe('Latihan 4 · Build-Once Compliance', () => {
  it('menolak fileReplacements dan menerima config runtime', () => {
    expect(isBuildOnceCompliant('{"budgets": []}')).toBe(true);
    expect(isBuildOnceCompliant('{"fileReplacements": []}')).toBe(false);
  });
});
