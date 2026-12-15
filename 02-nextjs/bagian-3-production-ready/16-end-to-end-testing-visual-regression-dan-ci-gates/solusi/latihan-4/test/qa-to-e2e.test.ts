// File: test/qa-to-e2e.test.ts
import { describe, expect, it } from 'vitest';
import { mapManualCheckToAssertion } from '../src/qa-to-e2e';

describe('Latihan 4 — Jembatan QA Manual ke Playwright', () => {
  it('mengubah checklist manual menjadi asersi Playwright', () => {
    expect(mapManualCheckToAssertion('status-404')).toContain('404');
    expect(mapManualCheckToAssertion('no-console-error')).toContain('consoleErrors');
  });
});
