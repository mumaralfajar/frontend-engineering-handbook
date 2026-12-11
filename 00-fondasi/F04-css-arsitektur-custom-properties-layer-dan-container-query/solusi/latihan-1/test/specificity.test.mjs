// File: test/specificity.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { compareSpec, specificityOf } from '../src/specificity.mjs';

test('specificityOf menghitung bobot klasik serta :where() = 0 dan :is()/:has() = max argumen', () => {
  assert.deepEqual(specificityOf(':where(#modal .header button)'), [0, 0, 0]);
  assert.deepEqual(specificityOf('.card:is(section, #featured)'), [1, 1, 0]);
  assert.deepEqual(specificityOf('.group:has(> input:invalid)'), [0, 2, 1]);
  assert.equal(compareSpec([1, 0, 0], [0, 12, 5]), 1);
});

test('selector multi-cabang mengambil cabang dengan bobot tertinggi dan menjaga :after / :WHERE() / [attr]', () => {
  assert.deepEqual(specificityOf('p, #main .lead::first-line'), [1, 1, 1]);
  assert.deepEqual(specificityOf('a[title="x, y"]:after'), [0, 1, 2]);
  assert.deepEqual(specificityOf(':WHERE(#hero)'), [0, 0, 0]);
  assert.throws(() => specificityOf(':has(.unclosed'), SyntaxError);
});
