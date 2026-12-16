// File: test/pii-redactor.test.ts
import { describe, expect, it } from 'vitest';
import { redactNikInLog } from '../src/pii-redactor.js';

describe('Latihan 4 · PII Redactor BR-04', () => {
  it('me-mask NIK 16 digit yang terselip di pesan log', () => {
    expect(redactNikInLog('Gagal verifikasi NIK 3171000000000001')).toBe(
      'Gagal verifikasi NIK 3171********0001'
    );
  });
});
