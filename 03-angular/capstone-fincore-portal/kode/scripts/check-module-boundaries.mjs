// File: scripts/check-module-boundaries.mjs
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LIBS_DIR = join(ROOT, 'src', 'app', 'libs');

const ALLOWED_IMPORTS = {
  feature: new Set(['feature', 'data-access', 'ui', 'util']),
  'data-access': new Set(['data-access', 'util']),
  ui: new Set(['ui', 'util']),
  util: new Set(['util']),
};

function getLayer(filePath) {
  const rel = relative(LIBS_DIR, filePath).replace(/\\/g, '/');
  const parts = rel.split('/');
  return parts.length >= 2 ? parts[1] : null;
}

function walkTs(dir) {
  const results = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      results.push(...walkTs(full));
    } else if (full.endsWith('.ts') && !full.endsWith('.spec.ts')) {
      results.push(full);
    }
  }
  return results;
}

const files = walkTs(LIBS_DIR);
const violations = [];

for (const file of files) {
  const sourceLayer = getLayer(file);
  if (!sourceLayer || !ALLOWED_IMPORTS[sourceLayer]) continue;

  const content = readFileSync(file, 'utf8');
  const importRegex = /from\s+['"](\.[^'"]+)['"]/g;
  for (const match of content.matchAll(importRegex)) {
    const targetPath = resolve(dirname(file), `${match[1]}.ts`);
    if (!targetPath.startsWith(LIBS_DIR)) continue;
    const targetLayer = getLayer(targetPath);
    if (targetLayer && !ALLOWED_IMPORTS[sourceLayer].has(targetLayer)) {
      violations.push(
        `${relative(ROOT, file)} (type:${sourceLayer}) dilarang mengimpor ${relative(ROOT, targetPath)} (type:${targetLayer})`
      );
    }
  }
}

if (violations.length > 0) {
  console.error('Pelanggaran batas modul Nx ditemukan:\n' + violations.join('\n'));
  process.exit(1);
}

console.log(`Nx module boundaries OK (${files.length} berkas library tervalidasi).`);
