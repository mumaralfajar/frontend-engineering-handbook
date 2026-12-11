// File: test/transfer-domain.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createAccountId,
  createTransferAmount,
  createTransferId,
  executeTransferRecord,
  validateTransferDraft,
} from '../src/transfer-domain.ts';

test('branded IDs memvalidasi format rekening & transfer serta menolak pencampuran nominal float', () => {
  const trf = createTransferId('TRF-202601');
  const src = createAccountId('ACC-100001');
  const dst = createAccountId('ACC-200002');
  const amt = createTransferAmount(500_000);

  assert.equal(executeTransferRecord(trf, src, dst, amt), 'TRF-202601: ACC-100001 -> ACC-200002 (500000 IDR)');
  assert.throws(() => executeTransferRecord(trf, src, src, amt), /tidak boleh sama/);
  assert.throws(() => createAccountId('TRF-202601'), TypeError);
  assert.throws(() => createTransferAmount(12.5), RangeError);
});

test('validateTransferDraft mengembalikan FieldErrors mapped type secara bersih', () => {
  assert.deepEqual(
    validateTransferDraft({ sourceAccount: 'ACC-100001', targetAccount: 'ACC-200002', amountIdr: 50_000 }),
    {},
  );
  const bad = validateTransferDraft({ sourceAccount: 'SALAH', targetAccount: 'ACC-200002', amountIdr: 0 });
  assert.match(bad.sourceAccount ?? '', /ACC-XXXXXX/);
  assert.match(bad.amountIdr ?? '', /positif/);
  assert.equal(Object.hasOwn(bad, 'targetAccount'), false);

  const sameAcc = validateTransferDraft({
    sourceAccount: 'ACC-100001',
    targetAccount: 'ACC-100001',
    amountIdr: 50_000,
  });
  assert.match(sameAcc.targetAccount ?? '', /tidak boleh sama/);
});
