// File: test/tokens.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditThemeCssTokens } from '../src/token-audit.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('tokens.css mendefinisikan 2-tier token Light dan Dark dengan kontras >= 4.5:1', async () => {
  const css = await fs.readFile(path.join(__dirname, '..', 'src', 'tokens.css'), 'utf8');
  const res = auditThemeCssTokens(css, {
    lightInkOnCard: { fg: '#0f172a', bg: '#ffffff' },
    lightAction: { fg: '#ffffff', bg: '#0f766e' },
    darkInkOnCard: { fg: '#f1f5f9', bg: '#1e293b' },
    darkAction: { fg: '#0f172a', bg: '#2dd4bf' },
  });
  assert.equal(res.ok, true);
  assert.deepEqual(res.failures, []);
});

test('auditThemeCssTokens gagal bila kombinasi warna tema gelap terlalu redup', async () => {
  const css = await fs.readFile(path.join(__dirname, '..', 'src', 'tokens.css'), 'utf8');
  const res = auditThemeCssTokens(css, {
    darkActionBad: { fg: '#ffffff', bg: '#2dd4bf' },
  });
  assert.equal(res.ok, false);
  assert.match(res.failures[0], /di bawah WCAG AA/);
});
