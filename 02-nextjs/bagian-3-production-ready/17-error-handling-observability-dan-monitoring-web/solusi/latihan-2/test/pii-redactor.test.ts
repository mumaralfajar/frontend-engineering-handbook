// File: test/pii-redactor.test.ts
import { describe, expect, it } from 'vitest';
import { redactTelemetryRecord } from '../src/pii-redactor';

describe('Latihan 2 — Redaksi PII UU PDP', () => {
  it('menyamarkan field sensitif dan mempertahankan metadata aman', () => {
    const out = redactTelemetryRecord({
      route: '/checkout',
      email: 'budi@nusamarket.test',
      nik: '3273010101950001',
    });
    expect(out).toEqual({
      route: '/checkout',
      email: '[REDACTED]',
      nik: '[REDACTED]',
    });
  });
});
