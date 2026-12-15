// File: test/web-security.test.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSessionCookieHeader,
  buildStrictCspHeader,
  generateCspNonce,
  verifyCsrfProtection,
} from '../src/csp-and-csrf.ts';
import {
  buildAuthorizationUrl,
  computeCodeChallengeS256,
  evaluateAuthStorageChoice,
  generatePkcePair,
  verifyPkceChallenge,
} from '../src/pkce-oauth.ts';
import { auditUnsafeDomPatterns, escapeHtml, sanitizeSafeUrl } from '../src/xss-defense.ts';

test('escapeHtml dan sanitizeSafeUrl melumpuhkan vektor Stored/Reflected/DOM XSS', () => {
  assert.equal(
    escapeHtml('<script>alert("xss")</script>'),
    '&lt;script&gt;alert(&quot;xss&quot;)&lt;&#x2F;script&gt;',
  );
  assert.equal(sanitizeSafeUrl('javascript:alert(1)'), '#');
  assert.equal(sanitizeSafeUrl('  data:text/html,<script>  '), '#');
  assert.equal(sanitizeSafeUrl('//evil.test/steal'), '#');
  assert.equal(sanitizeSafeUrl('/\\evil.test/steal'), '#');
  assert.equal(sanitizeSafeUrl('/orders/ORD-1'), '/orders/ORD-1');
  assert.equal(sanitizeSafeUrl('https://nusamarket.test/items?id=2'), 'https://nusamarket.test/items?id=2');

  const findings = auditUnsafeDomPatterns('box.innerHTML = userInput; document.write(x);');
  assert.deepEqual(findings, ['innerHTML assignment', 'document.write']);
});

test('CSP nonce, Trusted Types, HttpOnly SameSite cookie, dan CSRF verifier menolak serangan cross-site', () => {
  const nonce = generateCspNonce();
  const csp = buildStrictCspHeader({ nonce, enableTrustedTypes: true, reportUri: '/csp-report' });
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /require-trusted-types-for 'script'/);
  assert.ok(csp.includes(`'nonce-${nonce}'`));
  assert.throws(
    () => buildStrictCspHeader({ nonce, reportUri: '/csp; script-src *' }),
    RangeError,
  );

  const setCookie = buildSessionCookieHeader({
    name: 'sid',
    value: 'tok_aman_abc_12345',
    sameSite: 'Strict',
  });
  assert.match(setCookie, /HttpOnly; Secure; SameSite=Strict/);
  assert.throws(() => buildSessionCookieHeader({ name: 'sid', value: 'bad; evil' }), TypeError);

  const crossSite = verifyCsrfProtection({
    method: 'POST',
    origin: 'https://evil.test',
    expectedOrigin: 'https://antrerapi.test',
    secFetchSite: 'cross-site',
    cookieToken: 'csrf_token_secret_123',
    headerToken: 'csrf_token_secret_123',
  });
  assert.equal(crossSite.ok, false);

  const tokenMismatch = verifyCsrfProtection({
    method: 'POST',
    origin: 'https://antrerapi.test',
    expectedOrigin: 'https://antrerapi.test',
    secFetchSite: 'same-origin',
    cookieToken: 'csrf_token_secret_123',
    headerToken: 'csrf_token_wrong_999',
  });
  assert.equal(tokenMismatch.ok, false);

  const validPost = verifyCsrfProtection({
    method: 'POST',
    origin: 'https://antrerapi.test',
    expectedOrigin: 'https://antrerapi.test',
    secFetchSite: 'same-origin',
    cookieToken: 'csrf_token_secret_123',
    headerToken: 'csrf_token_secret_123',
  });
  assert.equal(validPost.ok, true);
});

test('PKCE S256 Web Crypto menghasilkan pair valid dan menolak verifier salah maupun token di localStorage', async () => {
  const pkce = await generatePkcePair();
  assert.equal(pkce.codeChallengeMethod, 'S256');
  assert.equal(await verifyPkceChallenge(pkce.codeVerifier, pkce.codeChallenge), true);
  assert.equal(
    await verifyPkceChallenge('salah_verifier_yang_panjangnya_lebih_dari_43_karakter', pkce.codeChallenge),
    false,
  );
  await assert.rejects(() => computeCodeChallengeS256('pendek'), RangeError);
  await assert.rejects(
    () => computeCodeChallengeS256(`${'a'.repeat(42)}!`),
    RangeError,
  );

  const authUrl = buildAuthorizationUrl({
    authorizeEndpoint: 'https://auth.fincore.test/oauth/authorize',
    clientId: 'fincore-portal',
    redirectUri: 'https://fincore.test/callback',
    scope: 'openid profile',
    codeChallenge: pkce.codeChallenge,
    state: pkce.state,
  });
  assert.match(authUrl, /code_challenge_method=S256/);
  assert.throws(
    () =>
      buildAuthorizationUrl({
        authorizeEndpoint: 'http://auth.fincore.test/oauth/authorize',
        clientId: 'c',
        redirectUri: 'https://fincore.test/cb',
        scope: 'openid',
        codeChallenge: pkce.codeChallenge,
        state: pkce.state,
      }),
    /HTTPS/,
  );
  assert.throws(
    () =>
      buildAuthorizationUrl({
        authorizeEndpoint: 'https://auth.fincore.test/oauth/authorize',
        clientId: 'c',
        redirectUri: 'http://fincore.test/cb',
        scope: 'openid',
        codeChallenge: pkce.codeChallenge,
        state: pkce.state,
      }),
    /HTTPS/,
  );

  assert.equal(evaluateAuthStorageChoice('localStorage').allowed, false);
  assert.equal(evaluateAuthStorageChoice('bff-httponly-cookie').allowed, true);
});
