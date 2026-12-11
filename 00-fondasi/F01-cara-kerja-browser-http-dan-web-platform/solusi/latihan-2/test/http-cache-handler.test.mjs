// File: test/http-cache-handler.test.mjs
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildCachedResponse } from '../src/http-cache-handler.mjs';

describe('Latihan 2 · Kebijakan Cache-Control dan ETag/304', () => {
  it('HTML entrypoint memakai no-cache dan mengembalikan 304 bila ETag cocok', () => {
    const html = '<html><body><h1>App v1</h1></body></html>';
    const first = buildCachedResponse({ kind: 'html', body: html });
    assert.equal(first.status, 200);
    assert.equal(first.headers['Cache-Control'], 'no-cache, must-revalidate');

    const second = buildCachedResponse({
      kind: 'html',
      body: html,
      requestHeaders: { 'If-None-Match': first.headers.ETag },
    });
    assert.equal(second.status, 304);
    assert.equal(second.body, '');
  });

  it('asset ber-hash di-cache immutable 1 tahun', () => {
    const asset = buildCachedResponse({ kind: 'asset', body: 'console.log(1);' });
    assert.equal(asset.headers['Cache-Control'], 'public, max-age=31536000, immutable');
  });

  it('endpoint private tidak pernah di-cache dan tidak menerima 304 stale', () => {
    const priv = buildCachedResponse({
      kind: 'private',
      body: '{"balance":500000}',
      requestHeaders: { 'If-None-Match': '*' },
    });
    assert.equal(priv.status, 200);
    assert.equal(priv.headers['Cache-Control'], 'private, no-store');
  });
});
