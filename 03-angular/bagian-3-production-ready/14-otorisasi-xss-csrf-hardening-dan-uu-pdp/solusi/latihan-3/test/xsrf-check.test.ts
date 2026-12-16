// File: test/xsrf-check.test.ts
import { describe, expect, it } from 'vitest';
import { validateXsrfDoubleSubmit } from '../src/xsrf-check.js';

describe('Latihan 3 · XSRF Double-Submit', () => {
  it('mewajibkan kecocokan token cookie dan header untuk POST/PUT/DELETE', () => {
    expect(validateXsrfDoubleSubmit('GET', undefined, undefined)).toBe(true);
    expect(validateXsrfDoubleSubmit('POST', 'token-1234567890ab', 'token-1234567890ab')).toBe(true);
    expect(validateXsrfDoubleSubmit('POST', 'token-1234567890ab', 'mismatch')).toBe(false);
  });
});
