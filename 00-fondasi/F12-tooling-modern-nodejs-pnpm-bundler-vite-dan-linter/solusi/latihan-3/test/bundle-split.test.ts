// File: test/bundle-split.test.ts
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { ASYNC_FEATURE_MARKER } from '../src/feature-chunk.ts';
import { DEAD_CODE_MARKER } from '../src/dead-module.ts';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('Vite 8 menghasilkan chunk terpisah untuk dynamic import dan membuang DEAD_CODE_MARKER', async (t) => {
  const outDir = await fs.mkdtemp(path.join(os.tmpdir(), 'f12-latihan3-'));
  t.after(() => fs.rm(outDir, { recursive: true, force: true }));

  await build({
    root: ROOT_DIR,
    logLevel: 'silent',
    build: { outDir, emptyOutDir: true },
  });

  const assets = (await fs.readdir(path.join(outDir, 'assets'))).filter((f) => f.endsWith('.js'));
  assert.ok(assets.length >= 2);

  const bundles = await Promise.all(
    assets.map((f) => fs.readFile(path.join(outDir, 'assets', f), 'utf8')),
  );
  assert.equal(bundles.some((b) => b.includes(DEAD_CODE_MARKER)), false);
  assert.equal(bundles.filter((b) => b.includes(ASYNC_FEATURE_MARKER)).length, 1);
});
