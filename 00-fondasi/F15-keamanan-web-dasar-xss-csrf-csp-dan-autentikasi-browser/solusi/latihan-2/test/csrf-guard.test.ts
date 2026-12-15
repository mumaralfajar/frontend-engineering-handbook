// File: test/csrf-guard.test.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSessionCookieHeader, verifyCsrfProtection } from '../src/csrf-guard.ts';

test('verifyCsrfProtection dan buildSessionCookieHeader menegakkan pertahanan berlapis', () => {
  const header = buildSessionCookieHeader({
    name: 'sid',
    value: 'sess_xyz_987654321',
    sameSite: 'Strict',
  });
  assert.match(header, /HttpOnly; Secure; SameSite=Strict/);

  assert.equal(
    verifyCsrfProtection({
      method: 'GET',
      origin: undefined,
      expectedOrigin: 'https://antrerapi.test',
      cookieToken: undefined,
      headerToken: undefined,
    }).ok,
    true,
  );

  assert.equal(
    verifyCsrfProtection({
      method: 'POST',
      origin: 'https://antrerapi.test',
      expectedOrigin: 'https://antrerapi.test',
      secFetchSite: 'cross-site',
      cookieToken: 'csrf_token_panjang_aman',
      headerToken: 'csrf_token_panjang_aman',
    }).ok,
    false,
  );

  assert.equal(
    verifyCsrfProtection({
      method: 'POST',
      origin: 'https://antrerapi.test',
      expectedOrigin: 'https://antrerapi.test',
      secFetchSite: 'same-origin',
      cookieToken: 'csrf_token_panjang_aman',
      headerToken: 'csrf_token_panjang_aman',
    }).ok,
    true,
  );
});
