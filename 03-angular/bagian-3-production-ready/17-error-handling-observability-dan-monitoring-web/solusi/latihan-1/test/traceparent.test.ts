// File: test/traceparent.test.ts
import { describe, expect, it } from 'vitest';
import { buildW3cTraceparent, isValidW3cTraceparent } from '../src/traceparent.js';

describe('Latihan 1 · W3C Traceparent', () => {
  it('memvalidasi format 00-32hex-16hex-01', () => {
    const valid = buildW3cTraceparent('a'.repeat(32), 'b'.repeat(16));
    expect(isValidW3cTraceparent(valid)).toBe(true);
    expect(isValidW3cTraceparent('invalid-trace')).toBe(false);
  });
});
