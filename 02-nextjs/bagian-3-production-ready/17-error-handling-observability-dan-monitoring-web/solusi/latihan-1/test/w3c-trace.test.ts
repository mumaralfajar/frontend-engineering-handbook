// File: test/w3c-trace.test.ts
import { describe, expect, it } from 'vitest';
import { extractTraceId, formatTraceparent } from '../src/w3c-trace';

describe('Latihan 1 — W3C Traceparent', () => {
  it('memformat dan mengekstrak traceId 32-hex', () => {
    const header = formatTraceparent('a'.repeat(32), 'b'.repeat(16));
    expect(extractTraceId(header)).toBe('a'.repeat(32));
  });
});
