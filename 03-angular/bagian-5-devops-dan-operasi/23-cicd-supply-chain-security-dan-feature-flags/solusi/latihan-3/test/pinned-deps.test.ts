// File: test/pinned-deps.test.ts
import { describe, expect, it } from 'vitest';
import { auditPinnedDependencies } from '../src/pinned-deps.js';

describe('Latihan 3 · Pinned Dependencies Audit', () => {
  it('menerima semver exact dan menolak range ^ / ~ / latest', () => {
    expect(
      auditPinnedDependencies({ '@angular/core': '22.3.3', rxjs: '7.8.2' })
    ).toBe(true);
    expect(auditPinnedDependencies({ rxjs: '^7.8.2' })).toBe(false);
    expect(auditPinnedDependencies({ rxjs: 'latest' })).toBe(false);
  });
});
