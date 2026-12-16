// File: test/transfer-state-key.test.ts
import { describe, expect, it } from 'vitest';
import { createSafeTransferKey } from '../src/transfer-state-key.js';

describe('Latihan 4 · Safe TransferState Key', () => {
  it('menolak NIK 16 digit (BR-04) dan menormalkan key publik', () => {
    expect(createSafeTransferKey('kurs', 'usd')).toBe('fincore:kurs:USD');
    expect(() =>
      createSafeTransferKey('cif', '3171000000000001')
    ).toThrow(/BR-04/);
  });
});
