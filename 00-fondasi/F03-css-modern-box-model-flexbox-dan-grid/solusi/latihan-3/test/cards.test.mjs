// File: test/cards.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeAutoColumns, validateSubgridDeckCss } from '../src/grid-audit.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('cards.css lolos pola responsive minmax(min(..., 100%), 1fr) dan subgrid 3 baris', async () => {
  const css = await fs.readFile(path.join(__dirname, '..', 'src', 'cards.css'), 'utf8');
  const html = await fs.readFile(path.join(__dirname, '..', 'src', 'cards.html'), 'utf8');
  assert.match(html, /class="deck"/);
  assert.deepEqual(validateSubgridDeckCss(css), { ok: true, missing: [] });
});

test('computeAutoColumns membedakan ekspansi auto-fit vs reservasi slot auto-fill', () => {
  const fitTwo = computeAutoColumns({ containerWidthPx: 1100, minTrackPx: 240, gapPx: 16, itemCount: 2, mode: 'auto-fit' });
  const fillTwo = computeAutoColumns({ containerWidthPx: 1100, minTrackPx: 240, gapPx: 16, itemCount: 2, mode: 'auto-fill' });
  assert.equal(fitTwo.maxCols, 4);
  assert.equal(fitTwo.columns, 2);
  assert.equal(fillTwo.columns, 4);
  assert.ok(fitTwo.widthPx > fillTwo.widthPx);
});
