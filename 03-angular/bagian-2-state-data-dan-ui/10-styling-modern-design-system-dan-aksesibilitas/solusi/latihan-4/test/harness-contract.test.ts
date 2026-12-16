// File: test/harness-contract.test.ts
import { describe, expect, it } from 'vitest';
import { isStableHarnessSelector } from '../src/harness-contract.js';

describe('Latihan 4 · Harness Selector Contract', () => {
  it('menerima selector stabil dan menolak kelas internal MDC/Material', () => {
    expect(isStableHarnessSelector('[data-testid="confirm-btn"]')).toBe(true);
    expect(isStableHarnessSelector('[role="dialog"]')).toBe(true);
    expect(isStableHarnessSelector('.mdc-button__label')).toBe(false);
    expect(isStableHarnessSelector('.mat-raised-button')).toBe(false);
  });
});
