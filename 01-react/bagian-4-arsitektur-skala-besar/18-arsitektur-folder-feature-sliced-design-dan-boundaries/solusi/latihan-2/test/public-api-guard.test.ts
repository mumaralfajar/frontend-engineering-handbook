// File: test/public-api-guard.test.ts
import { describe, expect, it } from 'vitest';
import { validatePublicApiImport } from '../src/public-api-guard.ts';

describe('Latihan 2 · validatePublicApiImport', () => {
  it('menerima Public API slice dan menolak deep import internal', () => {
    expect(validatePublicApiImport('entities/booking')).toBe(true);
    expect(validatePublicApiImport('entities/booking/index.ts')).toBe(true);
    expect(validatePublicApiImport('entities/booking/model/booking.ts')).toBe(false);
  });
});
