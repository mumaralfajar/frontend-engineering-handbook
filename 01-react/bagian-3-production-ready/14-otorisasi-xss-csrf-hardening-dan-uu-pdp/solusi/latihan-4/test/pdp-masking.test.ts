// File: test/pdp-masking.test.ts
import { describe, expect, it } from 'vitest';
import { maskNik, maskPhone, redactPiiForLog } from '../src/pdp-masking.ts';

describe('Latihan 4 · UU PDP Masking', () => {
  it('me-mask NIK, telepon, dan menyensor log audit', () => {
    expect(maskNik('3171000000000001')).toBe('3171********0001');
    expect(maskNik('31710001')).toBe('****');
    expect(maskPhone('081234568901')).toBe('0812-****-8901');
    expect(maskPhone('08125678')).toBe('****');
    expect(
      redactPiiForLog({
        event: 'checkin',
        nik: '3171000000000001',
        phone: '081234568901',
      }),
    ).toEqual({
      event: 'checkin',
      nik: '3171********0001',
      phone: '0812-****-8901',
    });
  });
});
