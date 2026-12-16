// File: test/telemetry-sanitizer.test.ts
import { describe, expect, it } from 'vitest';
import { sanitizeTelemetryPayload } from '../src/telemetry-sanitizer.js';

describe('Latihan 2 · Telemetry Sanitizer', () => {
  it('menyensor NIK BR-04 dan header Bearer token dari log', () => {
    const clean = sanitizeTelemetryPayload(
      'Error 500 NIK 3171000000000001 Authorization: Bearer secret.jwt.token'
    );
    expect(clean).toBe(
      'Error 500 NIK 3171********0001 Authorization: Bearer [REDACTED]'
    );
  });
});
