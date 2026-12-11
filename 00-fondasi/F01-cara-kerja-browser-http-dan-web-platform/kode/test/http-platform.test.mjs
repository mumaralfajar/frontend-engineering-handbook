// File: test/http-platform.test.mjs
import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApiServer } from '../src/api-server.mjs';
import { createAppServer } from '../src/app-server.mjs';
import { CACHE_PRESETS, computeStrongEtag, isIfNoneMatchFresh } from '../src/cache-etag.mjs';
import { buildPreflightHeaders, evaluateCors } from '../src/cors-policy.mjs';
import { buildSetCookie } from '../src/cookie-builder.mjs';

const activeServers = [];

async function listenEphemeral(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  activeServers.push(server);
  const address = server.address();
  return `http://127.0.0.1:${address.port}`;
}

afterEach(async () => {
  while (activeServers.length > 0) {
    const srv = activeServers.pop();
    await new Promise((resolve) => srv.close(resolve));
  }
});

describe('ETag dan Cache-Control', () => {
  it('menghasilkan strong ETag deterministik dan mendeteksi If-None-Match', () => {
    const etagA = computeStrongEtag('{"ok":true}');
    const etagB = computeStrongEtag('{"ok":true}');
    assert.equal(etagA, etagB);
    assert.match(etagA, /^"[0-9a-f]{16}"$/);
    assert.equal(isIfNoneMatchFresh({ 'if-none-match': etagA }, etagA), true);
    assert.equal(isIfNoneMatchFresh({ 'if-none-match': '"berbeda"' }, etagA), false);
  });

  it('mengembalikan 304 Not Modified saat If-None-Match cocok dan mengekspos ETag untuk CORS', async () => {
    const allowedOrigin = 'http://127.0.0.1:3101';
    const apiBase = await listenEphemeral(
      createApiServer({ allowedOrigins: [allowedOrigin] }),
    );
    const first = await fetch(`${apiBase}/api/catalog`, {
      headers: { Origin: allowedOrigin },
    });
    assert.equal(first.status, 200);
    assert.equal(first.headers.get('cache-control'), CACHE_PRESETS.revalidateHtml);
    assert.equal(first.headers.get('access-control-expose-headers'), 'ETag');
    const etag = first.headers.get('etag');
    assert.ok(etag);

    const preflight = await fetch(`${apiBase}/api/catalog`, {
      method: 'OPTIONS',
      headers: {
        Origin: allowedOrigin,
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'If-None-Match',
      },
    });
    assert.equal(preflight.status, 204);
    assert.match(preflight.headers.get('access-control-allow-headers') ?? '', /If-None-Match/);

    const second = await fetch(`${apiBase}/api/catalog`, {
      headers: { Origin: allowedOrigin, 'If-None-Match': etag },
    });
    assert.equal(second.status, 304);
    assert.equal(await second.text(), '');
  });

  it('menyajikan asset ber-hash dengan Cache-Control immutable 1 tahun', async () => {
    const apiBase = await listenEphemeral(createApiServer());
    const res = await fetch(`${apiBase}/api/assets/app.a1b2c3.js`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), CACHE_PRESETS.immutableAsset);
  });
});

describe('Kebijakan CORS dan Preflight OPTIONS', () => {
  it('menolak wildcard * jika allowCredentials = true', () => {
    assert.throws(
      () =>
        evaluateCors({
          origin: 'http://127.0.0.1:3101',
          allowList: ['*'],
          allowCredentials: true,
        }),
      /credentials: true/,
    );
  });

  it('menyertakan Vary: Origin dan menolak origin asing saat preflight OPTIONS', async () => {
    const allowedOrigin = 'http://127.0.0.1:3101';
    const apiBase = await listenEphemeral(createApiServer({ allowedOrigins: [allowedOrigin] }));

    const okPreflight = await fetch(`${apiBase}/api/orders`, {
      method: 'OPTIONS',
      headers: {
        Origin: allowedOrigin,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'Content-Type, X-Idempotency-Key',
      },
    });
    assert.equal(okPreflight.status, 204);
    assert.equal(okPreflight.headers.get('access-control-allow-origin'), allowedOrigin);
    assert.equal(okPreflight.headers.get('vary'), 'Origin');

    const badPreflight = await fetch(`${apiBase}/api/orders`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil.test' },
    });
    assert.equal(badPreflight.status, 403);
    assert.equal(badPreflight.headers.get('access-control-allow-origin'), null);
  });

  it('helper buildPreflightHeaders mencantumkan header idempotency yang diizinkan', () => {
    const result = buildPreflightHeaders({
      origin: 'http://127.0.0.1:3101',
      allowList: ['http://127.0.0.1:3101'],
      allowCredentials: true,
    });
    assert.equal(result.allowed, true);
    assert.match(result.headers['Access-Control-Allow-Headers'], /X-Idempotency-Key/);
  });
});

describe('Cookie keamanan dan App server HTML', () => {
  it('mewajibkan atribut Secure bila SameSite=None', () => {
    assert.throws(
      () => buildSetCookie({ name: 'sid', value: '1', sameSite: 'None', secure: false }),
      /Secure/,
    );
    const valid = buildSetCookie({ name: 'sid', value: 'abc', httpOnly: true, secure: true, sameSite: 'Strict' });
    assert.match(valid, /HttpOnly/);
    assert.match(valid, /Secure/);
    assert.match(valid, /SameSite=Strict/);
  });

  it('endpoint /api/session mengirim cookie HttpOnly dan header private no-store', async () => {
    const apiBase = await listenEphemeral(
      createApiServer({ allowedOrigins: ['http://127.0.0.1:3101'], secureCookies: false }),
    );
    const res = await fetch(`${apiBase}/api/session`, {
      method: 'POST',
      headers: { Origin: 'http://127.0.0.1:3101' },
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), CACHE_PRESETS.noStorePrivate);
    const setCookie = res.headers.get('set-cookie') ?? '';
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /SameSite=Lax/);
  });

  it('app server menyajikan index.html dengan Cache-Control no-cache dan mendukung 304', async () => {
    const appBase = await listenEphemeral(createAppServer());
    const first = await fetch(`${appBase}/`);
    assert.equal(first.status, 200);
    const html = await first.text();
    assert.match(html, /Lab F01/);
    const second = await fetch(`${appBase}/`, {
      headers: { 'If-None-Match': first.headers.get('etag') },
    });
    assert.equal(second.status, 304);
  });
});
