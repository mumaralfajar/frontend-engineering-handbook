// File: test/shell.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditShellCss } from '../src/shell-audit.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('shell.css lolos semua syarat Grid area, 100dvh fallback, sticky header, dan min-width: 0', async () => {
  const css = await fs.readFile(path.join(__dirname, '..', 'src', 'shell.css'), 'utf8');
  const html = await fs.readFile(path.join(__dirname, '..', 'src', 'shell.html'), 'utf8');
  assert.match(html, /class="toolbar-title"/);
  assert.deepEqual(auditShellCss(css), { ok: true, issues: [] });
});

test('auditShellCss menolak CSS toolbar yang melupakan min-width: 0', () => {
  const bad = `
    *, *::before, *::after { box-sizing: border-box; }
    .shell { min-height: 100vh; min-height: 100dvh; grid-template-areas: "header"; }
    .shell-header { position: sticky; }
    .toolbar-title { overflow: hidden; }
  `;
  const res = auditShellCss(bad);
  assert.equal(res.ok, false);
  assert.match(res.issues[0], /min-width: 0/);
});
