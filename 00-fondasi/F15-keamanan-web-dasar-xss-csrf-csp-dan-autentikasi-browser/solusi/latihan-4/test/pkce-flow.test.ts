// File: test/pkce-flow.test.ts
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import { createAuthorizationServer, sha256Base64Url } from '../src/pkce-flow.ts';

test('siklus penuh OAuth 2.0 PKCE S256 menjaga state anti-CSRF, verifier, dan single-use code', async () => {
  const server = createAuthorizationServer();
  const verifier = randomBytes(32).toString('base64url');
  const challenge = await sha256Base64Url(verifier);
  const state = randomBytes(16).toString('base64url');

  const auth = server.issueAuthorizationCode({
    clientId: 'fincore-web',
    codeChallenge: challenge,
    codeChallengeMethod: 'S256',
    state,
  });

  // 1. State mismatch (login CSRF) harus ditolak sebelum menukar kode
  await assert.rejects(
    () =>
      server.exchangeCodeForSession({
        clientId: 'fincore-web',
        code: auth.code,
        returnedState: 'state_serangan_palsu',
        storedState: state,
        codeVerifier: verifier,
      }),
    /Login CSRF/,
  );

  // 2. Penukaran sah menerbitkan cookie BFF HttpOnly & menandai kode terpakai
  const session = await server.exchangeCodeForSession({
    clientId: 'fincore-web',
    code: auth.code,
    returnedState: auth.state,
    storedState: state,
    codeVerifier: verifier,
  });
  assert.match(session.sessionCookie, /^bff_sid=.*; HttpOnly; Secure; SameSite=Lax$/);

  // 3. Replay authorization code yang sama harus ditolak
  await assert.rejects(
    () =>
      server.exchangeCodeForSession({
        clientId: 'fincore-web',
        code: auth.code,
        returnedState: auth.state,
        storedState: state,
        codeVerifier: verifier,
      }),
    /replay ditolak/,
  );

  // 4. Verifier salah ditolak
  const auth2 = server.issueAuthorizationCode({
    clientId: 'fincore-web',
    codeChallenge: challenge,
    codeChallengeMethod: 'S256',
    state,
  });
  const wrongVerifier = randomBytes(32).toString('base64url');
  await assert.rejects(
    () =>
      server.exchangeCodeForSession({
        clientId: 'fincore-web',
        code: auth2.code,
        returnedState: auth2.state,
        storedState: state,
        codeVerifier: wrongVerifier,
      }),
    /Verifikasi PKCE/,
  );
});
