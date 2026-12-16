// File: test/http-contract.test.ts
import { describe, expect, it } from 'vitest';
import { verifyTransferHttpPayload } from '../src/http-contract.js';

describe('Latihan 3 · HTTP Payload Contract', () => {
  it('mewajibkan idempotencyKey non-kosong dan amountIdr integer positif', () => {
    expect(
      verifyTransferHttpPayload({ idempotencyKey: 'KEY-1', amountIdr: 50000 })
    ).toBe(true);
    expect(
      verifyTransferHttpPayload({ idempotencyKey: '', amountIdr: 50000 })
    ).toBe(false);
    expect(
      verifyTransferHttpPayload({ idempotencyKey: 'KEY-2', amountIdr: 10.5 })
    ).toBe(false);
  });
});
