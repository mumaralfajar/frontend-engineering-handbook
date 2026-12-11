// File: test/origin-checker.test.mjs
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isSameOrigin } from '../src/origin-checker.mjs';

describe('Latihan 1 · Pengecek Same-Origin', () => {
  it('menganggap path berbeda dengan port default eksplisit sebagai same-origin', () => {
    assert.equal(
      isSameOrigin('https://nusamarket.test/products', 'https://nusamarket.test:443/cart'),
      true,
    );
    assert.equal(
      isSameOrigin('http://localhost:80/a', 'http://localhost/b'),
      true,
    );
  });

  it('menolak perbedaan scheme, subdomain, atau port', () => {
    assert.equal(isSameOrigin('http://nusamarket.test', 'https://nusamarket.test'), false);
    assert.equal(isSameOrigin('https://app.nusamarket.test', 'https://api.nusamarket.test'), false);
    assert.equal(isSameOrigin('http://127.0.0.1:3101', 'http://127.0.0.1:3102'), false);
  });

  it('menolak URL tidak valid atau skema non-web', () => {
    assert.equal(isSameOrigin('not-a-url', 'https://nusamarket.test'), false);
    assert.equal(isSameOrigin('null', 'https://nusamarket.test'), false);
  });
});
