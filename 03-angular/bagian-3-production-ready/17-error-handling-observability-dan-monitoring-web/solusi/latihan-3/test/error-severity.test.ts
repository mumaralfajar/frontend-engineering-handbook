// File: test/error-severity.test.ts
import { describe, expect, it } from 'vitest';
import { classifyErrorSeverity } from '../src/error-severity.js';

describe('Latihan 3 · Error Severity Classifier', () => {
  it('mengklasifikasikan 5xx/unhandled sebagai FATAL dan 4xx sebagai WARN', () => {
    expect(classifyErrorSeverity(503, false)).toBe('FATAL');
    expect(classifyErrorSeverity(undefined, true)).toBe('FATAL');
    expect(classifyErrorSeverity(404, false)).toBe('WARN');
  });
});
