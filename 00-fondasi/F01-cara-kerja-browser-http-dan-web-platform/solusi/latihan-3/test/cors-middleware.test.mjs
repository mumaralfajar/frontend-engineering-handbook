// File: test/cors-middleware.test.mjs
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolveCorsResponse } from '../src/cors-middleware.mjs';

describe('Latihan 3 · Kebijakan CORS dan Preflight', () => {
  it('melempar error bila wildcard * digabung dengan allowCredentials = true', () => {
    assert.throws(
      () =>
        resolveCorsResponse({
          method: 'GET',
          origin: 'https://antrerapi.test',
          allowList: ['*'],
          allowCredentials: true,
        }),
      /Fetch Standard/,
    );
  });

  it('menjawab 204 preflight dengan Vary: Origin untuk origin terdaftar', () => {
    const res = resolveCorsResponse({
      method: 'OPTIONS',
      origin: 'https://console.antrerapi.test',
      allowList: ['https://console.antrerapi.test'],
      allowCredentials: true,
    });
    assert.equal(res.status, 204);
    assert.equal(res.headers['Access-Control-Allow-Origin'], 'https://console.antrerapi.test');
    assert.equal(res.headers['Access-Control-Allow-Credentials'], 'true');
    assert.equal(res.headers.Vary, 'Origin');
  });

  it('menolak origin asing dengan status 403 sambil tetap menyertakan Vary: Origin', () => {
    const res = resolveCorsResponse({
      method: 'POST',
      origin: 'https://phishing.test',
      allowList: ['https://console.antrerapi.test'],
    });
    assert.equal(res.status, 403);
    assert.equal(res.headers.Vary, 'Origin');
    assert.equal(res.headers['Access-Control-Allow-Origin'], undefined);
  });
});
