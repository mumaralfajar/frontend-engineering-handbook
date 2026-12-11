// File: test/layer.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditLayeredCss } from '../src/layer-audit.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('refactored.css bebas !important dan mendeklarasikan 5 @layer sesuai urutan', async () => {
  const css = await fs.readFile(path.join(__dirname, '..', 'src', 'refactored.css'), 'utf8');
  assert.deepEqual(auditLayeredCss(css), { ok: true, issues: [] });
});

test('auditLayeredCss mendeteksi !important dan urutan @layer yang salah', () => {
  const bad = '@layer utilities, components;\n.u-danger { color: red !important; }';
  const res = auditLayeredCss(bad);
  assert.equal(res.ok, false);
  assert.equal(res.issues.length, 2);
});
