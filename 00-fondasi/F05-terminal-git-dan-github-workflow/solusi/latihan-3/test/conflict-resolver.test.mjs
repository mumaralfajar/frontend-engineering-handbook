// File: test/conflict-resolver.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveConflicts } from '../src/conflict-resolver.mjs';

const SAMPLE = [
  "import { a } from './a.mjs';",
  '<<<<<<< HEAD',
  "const env = 'staging';",
  '=======',
  "const env = 'production';",
  '>>>>>>> origin/main',
  'console.log(env);',
].join('\n');

test('resolveConflicts menerapkan strategi ours, theirs, dan both tanpa menyisakan marker', () => {
  const ours = resolveConflicts(SAMPLE, 'ours');
  assert.equal(ours.resolvedCount, 1);
  assert.match(ours.content, /'staging'/);
  assert.doesNotMatch(ours.content, /<<<<<<</);

  const theirs = resolveConflicts(SAMPLE, 'theirs');
  assert.match(theirs.content, /'production'/);

  const both = resolveConflicts(SAMPLE, 'both');
  assert.match(both.content, /'staging'[\s\S]*'production'/);
});

test('resolveConflicts mendukung diff3 ||||||| dan melempar SyntaxError pada marker tidak tertutup', () => {
  const diff3 = ['<<<<<<< HEAD', 'const x = 1;', '||||||| base', 'const x = 0;', '=======', 'const x = 2;', '>>>>>>> feat'].join('\n');
  assert.equal(resolveConflicts(diff3, 'ours').content, 'const x = 1;');
  assert.throws(() => resolveConflicts('<<<<<<< HEAD\na', 'ours'), SyntaxError);
});
