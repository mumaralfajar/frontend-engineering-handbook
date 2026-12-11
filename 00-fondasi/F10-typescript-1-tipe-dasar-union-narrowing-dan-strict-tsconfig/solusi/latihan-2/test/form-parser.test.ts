// File: test/form-parser.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { isCustomerIntakeInput, parseCustomerIntake } from '../src/form-parser.ts';

test('parseCustomerIntake menormalisasi payload valid dari unknown', () => {
  const parsed = parseCustomerIntake({
    fullName: '  Siti Rahma  ',
    email: 'Siti@Example.com',
    nik: '3171000000000001',
    hasConsent: true,
  });

  assert.equal(parsed.fullName, 'Siti Rahma');
  assert.equal(parsed.email, 'siti@example.com');
  assert.equal(parsed.hasConsent, true);
});

test('isCustomerIntakeInput menolak non-objek, NIK bukan 16 digit, atau consent false', () => {
  assert.equal(isCustomerIntakeInput(null), false);
  assert.equal(
    isCustomerIntakeInput({ fullName: 'Budi', email: 'budi@antrerapi.test', nik: '123', hasConsent: true }),
    false,
  );
  assert.throws(
    () =>
      parseCustomerIntake({
        fullName: 'Budi',
        email: 'budi@antrerapi.test',
        nik: '3171000000000001',
        hasConsent: false,
      }),
    TypeError,
  );
});
