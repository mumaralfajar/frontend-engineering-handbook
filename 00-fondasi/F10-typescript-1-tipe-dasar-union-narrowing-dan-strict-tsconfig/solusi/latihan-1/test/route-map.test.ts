// File: test/route-map.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { APP_ROUTES, canVisitRoute } from '../src/route-map.ts';

test('APP_ROUTES menjaga path literal dan memeriksa otorisasi role', () => {
  assert.equal(APP_ROUTES.checkout.path, '/checkout');
  assert.equal(canVisitRoute('home', 'public'), true);
  assert.equal(canVisitRoute('checkout', 'public'), false);
  assert.equal(canVisitRoute('audit', 'member'), false);
  assert.equal(canVisitRoute('audit', 'admin'), true);
});
