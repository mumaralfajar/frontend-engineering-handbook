// File: test/proto-cache.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createEntityMemoCache, tracePrototypeNames } from '../src/proto-cache.mjs';

test('tracePrototypeNames memetakan rantai prototipe class modern dan konsisten mengembalikan [] pada primitif', () => {
  class BaseWidget {}
  class ChartWidget extends BaseWidget {}
  const widget = new ChartWidget();
  assert.deepEqual(tracePrototypeNames(widget), ['ChartWidget', 'BaseWidget', 'Object']);
  assert.deepEqual(tracePrototypeNames(Object.create(null)), []);
  assert.deepEqual(tracePrototypeNames(42), []);
});

test('createEntityMemoCache menyimpan metadata untuk objek & fungsi tanpa membocorkan kunci primitif', () => {
  const store = createEntityMemoCache();
  const row = { id: 1, total: 5000 };
  const helperFn = () => 1;
  let calls = 0;

  const a = store.remember(row, (r) => {
    calls += 1;
    return `row-${r.id}`;
  });
  const b = store.remember(row, () => {
    calls += 1;
    return 'should-not-run';
  });
  store.remember(helperFn, () => 'fn-meta');

  assert.equal(a, 'row-1');
  assert.equal(b, 'row-1');
  assert.equal(calls, 1);
  assert.equal(store.has(row), true);
  assert.equal(store.has(helperFn), true);
  assert.throws(() => store.remember(123, () => 0), TypeError);
});
