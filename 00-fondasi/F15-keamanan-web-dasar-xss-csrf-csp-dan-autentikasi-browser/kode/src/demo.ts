// File: src/demo.ts
import {
  buildSessionCookieHeader,
  buildStrictCspHeader,
  generateCspNonce,
  verifyCsrfProtection,
} from './csp-and-csrf.ts';
import {
  buildAuthorizationUrl,
  evaluateAuthStorageChoice,
  generatePkcePair,
  verifyPkceChallenge,
} from './pkce-oauth.ts';
import { escapeHtml, sanitizeSafeUrl } from './xss-defense.ts';

console.log('Escape XSS:', escapeHtml('<img src=x onerror="alert(1)">'));
console.log('Sanitize URL:', sanitizeSafeUrl('javascript:alert(1)'), '|', sanitizeSafeUrl('https://nusamarket.test/produk'));

const nonce = generateCspNonce();
console.log('CSP:', buildStrictCspHeader({ nonce, enableTrustedTypes: true }));
console.log('Cookie:', buildSessionCookieHeader({ name: 'sid', value: 'sess_token_aman_001', sameSite: 'Lax' }));
console.log(
  'CSRF check:',
  verifyCsrfProtection({
    method: 'POST',
    origin: 'https://fincore.test',
    expectedOrigin: 'https://fincore.test',
    secFetchSite: 'same-origin',
    cookieToken: 'csrf_token_random_12345',
    headerToken: 'csrf_token_random_12345',
  }),
);

const pkce = await generatePkcePair();
const authUrl = buildAuthorizationUrl({
  authorizeEndpoint: 'https://auth.fincore.test/realms/portal/protocol/openid-connect/auth',
  clientId: 'fincore-web',
  redirectUri: 'https://fincore.test/callback',
  scope: 'openid profile',
  codeChallenge: pkce.codeChallenge,
  state: pkce.state,
});
console.log('PKCE verified:', await verifyPkceChallenge(pkce.codeVerifier, pkce.codeChallenge));
console.log('Auth URL:', authUrl);
console.log('BFF storage:', evaluateAuthStorageChoice('bff-httponly-cookie'));
