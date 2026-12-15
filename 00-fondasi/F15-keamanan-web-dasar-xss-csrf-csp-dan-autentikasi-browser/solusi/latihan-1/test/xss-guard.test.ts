// File: test/xss-guard.test.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { escapeHtmlText, sanitizeLinkHref } from '../src/xss-guard.ts';

test('escapeHtmlText dan sanitizeLinkHref menahan karakter XSS serta URL bypass', () => {
  assert.equal(
    escapeHtmlText(`<a href="javascript:alert('x')">klik</a>`),
    '&lt;a href=&quot;javascript:alert(&#39;x&#39;)&quot;&gt;klik&lt;&#x2F;a&gt;',
  );
  assert.equal(sanitizeLinkHref('jav\u0009ascript:alert(1)'), '#');
  assert.equal(sanitizeLinkHref('data:text/html,<svg onload=alert(1)>'), '#');
  assert.equal(sanitizeLinkHref('//phish.test/login'), '#');
  assert.equal(sanitizeLinkHref('/\\phish.test/login'), '#');
  assert.equal(sanitizeLinkHref('/akun/riwayat'), '/akun/riwayat');
  assert.equal(sanitizeLinkHref('https://nusamarket.test/bantuan'), 'https://nusamarket.test/bantuan');
});
