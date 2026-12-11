// File: test/biome-audit.test.ts
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { auditBiomeConfig, type BiomeConfigShape } from '../src/biome-audit.ts';

const PROJECT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

test('biome.json lokal memenuhi standar proyek dan menolak konfigurasi pincang', async () => {
  const raw = await fs.readFile(path.join(PROJECT_DIR, 'biome.json'), 'utf8');
  const parsed: unknown = JSON.parse(raw);
  assert.equal(isPlainObject(parsed), true);
  if (!isPlainObject(parsed)) return;

  const report = auditBiomeConfig(parsed satisfies BiomeConfigShape);
  assert.deepEqual(report, { ok: true, issues: [] });

  const missingDist = auditBiomeConfig({
    $schema: 'https://biomejs.dev/schemas/2.6.10/schema.json',
    files: { includes: ['**', '!!**/node_modules'] },
    formatter: { enabled: true, indentStyle: 'space' },
    linter: { enabled: true, rules: { preset: 'recommended' } },
  });
  assert.equal(missingDist.ok, false);
  assert.equal(missingDist.issues.length, 1);

  const broken = auditBiomeConfig({
    formatter: { enabled: false },
    linter: { enabled: false },
  });
  assert.equal(broken.ok, false);
  assert.equal(broken.issues.length, 4);
});
