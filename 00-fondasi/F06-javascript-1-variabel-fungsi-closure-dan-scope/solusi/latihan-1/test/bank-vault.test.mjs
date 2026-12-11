// File: test/bank-vault.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBankVault } from '../src/bank-vault.mjs';

test('createBankVault menjaga saldo privat dan memblokir mutasi history dari luar', () => {
  const vault = createBankVault(100000);
  assert.equal(vault.balance, undefined);
  assert.equal(vault.deposit(50000), 150000);
  assert.equal(vault.withdraw(20000), 130000);

  const hist = vault.getHistory();
  assert.equal(hist.length, 2);
  hist[0].amount = 999999;
  assert.equal(vault.getHistory()[0].amount, 50000);
});

test('createBankVault menolak penarikan melebihi saldo dan nominal negatif', () => {
  const vault = createBankVault(10000);
  assert.throws(() => vault.withdraw(20000), /Saldo tidak mencukupi/);
  assert.throws(() => vault.deposit(-500), RangeError);
});
