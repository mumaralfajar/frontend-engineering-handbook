// File: test/tooling.test.ts
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { assertPublicEnvSafe, readPublicConfig } from '../src/env-config.ts';
import { generateQuarterlySummary, HEAVY_REPORT_CHUNK_MARKER } from '../src/heavy-report.ts';
import { calculateSubtotalIdr, UNUSED_LEGACY_MARKUP_SENTINEL } from '../src/math-utils.ts';

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('readPublicConfig memakai fallback aman dan assertPublicEnvSafe menolak variabel rahasia VITE_*', () => {
  const cfg = readPublicConfig({
    VITE_APP_NAME: '  NusaMarket Tooling  ',
    VITE_API_BASE_URL: 'https://api.nusamarket.test',
  });
  assert.deepEqual(cfg, {
    appName: 'NusaMarket Tooling',
    apiBaseUrl: 'https://api.nusamarket.test',
  });

  const fallback = readPublicConfig({});
  assert.equal(fallback.appName, 'Frontend Handbook F12');

  assert.throws(
    () => assertPublicEnvSafe({ VITE_ADMIN_SECRET: 'rahasia-123' }),
    /Bahaya keamanan build/,
  );
  assert.throws(
    () => assertPublicEnvSafe({ VITE_ADMIN_TOKEN: 'tok-abc' }),
    /Bahaya keamanan build/,
  );
  assert.doesNotThrow(() => assertPublicEnvSafe({ DATABASE_SECRET: 'hanya-server' }));
});

test('calculateSubtotalIdr dan generateQuarterlySummary memvalidasi item integer', () => {
  const items = [
    { name: 'Kopi Gayo', unitPriceIdr: 85_000, qty: 2 },
    { name: 'Teh Tubruk', unitPriceIdr: 30_000, qty: 1 },
  ] as const;

  assert.equal(calculateSubtotalIdr(items), 200_000);
  assert.match(generateQuarterlySummary(items), /CHUNK_HEAVY_REPORT_F12/);
  assert.throws(
    () => calculateSubtotalIdr([{ name: 'Pecahan', unitPriceIdr: 12.5, qty: 1 }]),
    RangeError,
  );
});

test('vite build (Rolldown) mem-tree-shake kode mati dan memisahkan chunk dynamic import()', async (t) => {
  const tmpOut = await fs.mkdtemp(path.join(os.tmpdir(), 'f12-vite-build-'));
  t.after(() => fs.rm(tmpOut, { recursive: true, force: true }));

  await build({
    root: PROJECT_ROOT,
    logLevel: 'silent',
    build: {
      outDir: tmpOut,
      emptyOutDir: true,
    },
  });

  const indexHtml = await fs.readFile(path.join(tmpOut, 'index.html'), 'utf8');
  assert.match(indexHtml, /<script type="module"/);

  const assetFiles = await fs.readdir(path.join(tmpOut, 'assets'));
  const jsFiles = assetFiles.filter((f) => f.endsWith('.js'));
  assert.ok(
    jsFiles.length >= 2,
    `Minimal 2 JS chunk terpisah (entry + async), dapat ${jsFiles.length}`,
  );

  const jsContents = await Promise.all(
    jsFiles.map(async (f) => ({
      name: f,
      code: await fs.readFile(path.join(tmpOut, 'assets', f), 'utf8'),
    })),
  );

  // Pastikan kode yang tidak pernah diimpor terhapus oleh tree-shaking Rolldown
  for (const chunk of jsContents) {
    assert.equal(
      chunk.code.includes(UNUSED_LEGACY_MARKUP_SENTINEL),
      false,
      `Sentinel tree-shaking tidak boleh muncul di ${chunk.name}`,
    );
  }

  // Pastikan marker heavy-report berada di chunk terpisah dari entrypoint utama
  const heavyChunks = jsContents.filter((c) => c.code.includes(HEAVY_REPORT_CHUNK_MARKER));
  assert.equal(heavyChunks.length, 1);
  const entryChunks = jsContents.filter((c) => !c.code.includes(HEAVY_REPORT_CHUNK_MARKER));
  assert.ok(entryChunks.length >= 1);
});
