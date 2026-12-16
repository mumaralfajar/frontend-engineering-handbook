// File: test/transfer-adapter.test.ts
import { describe, expect, it } from 'vitest';
import { adaptCoreTransferResponse } from '../src/transfer-adapter.js';

describe('Latihan 2 · Core Transfer Adapter', () => {
  it('me-mask NIK BR-04 dan memvalidasi integer BR-02', () => {
    expect(
      adaptCoreTransferResponse({
        ref_no: 'REF-1',
        amount_idr: 750000,
        owner_nik: '3171000000000001',
      })
    ).toEqual({
      reference: 'REF-1',
      amountIdr: 750000,
      maskedNik: '3171********0001',
    });
  });
});
