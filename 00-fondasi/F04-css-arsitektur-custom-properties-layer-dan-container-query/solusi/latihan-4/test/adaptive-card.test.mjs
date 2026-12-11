// File: test/adaptive-card.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditAdaptiveAndMotionCss } from '../src/motion-audit.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('adaptive-card.css memenuhi syarat @container, :has(), GPU compositor, dan prefers-reduced-motion', async () => {
  const css = await fs.readFile(path.join(__dirname, '..', 'src', 'adaptive-card.css'), 'utf8');
  assert.deepEqual(auditAdaptiveAndMotionCss(css), { ok: true, issues: [] });
});

test('auditAdaptiveAndMotionCss menolak transition width tanpa prefers-reduced-motion', () => {
  const bad = `
    .box { container-type: inline-size; transition: width 200ms ease; }
    .box:has(input) { color: red; }
    @container (min-width: 20rem) { .box { padding: 1rem; } }
  `;
  const res = auditAdaptiveAndMotionCss(bad);
  assert.equal(res.ok, false);
  assert.equal(res.issues.length, 2);
});
