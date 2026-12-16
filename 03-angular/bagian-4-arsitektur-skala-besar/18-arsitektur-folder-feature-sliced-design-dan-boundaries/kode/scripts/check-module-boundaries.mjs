// File: scripts/check-module-boundaries.mjs
import fs from 'node:fs';
import path from 'node:path';

const ALLOWED = {
  util: new Set(['util']),
  ui: new Set(['ui', 'util']),
  'data-access': new Set(['data-access', 'util']),
  feature: new Set(['feature', 'data-access', 'ui', 'util']),
};

function layerOf(filePath) {
  const norm = filePath.replace(/\\/g, '/');
  for (const layer of ['feature', 'data-access', 'ui', 'util']) {
    if (norm.includes(`/${layer}/`)) return layer;
  }
  return null;
}

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (full.endsWith('.ts') && !full.endsWith('.spec.ts')) out.push(full);
  }
  return out;
}

const libsRoot = path.resolve('src/app/libs');
const files = walk(libsRoot);
const violations = [];

for (const file of files) {
  const sourceLayer = layerOf(file);
  if (!sourceLayer) continue;
  const content = fs.readFileSync(file, 'utf8');
  const importRegex = /from\s+['"](\.[^'"]+)['"]/g;
  let match;
  while ((match = importRegex.exec(content)) !== null) {
    const resolved = path.resolve(path.dirname(file), `${match[1]}.ts`);
    const targetLayer = layerOf(resolved);
    if (targetLayer && !ALLOWED[sourceLayer].has(targetLayer)) {
      violations.push(
        `${path.relative(libsRoot, file)} (${sourceLayer}) -> ${match[1]} (${targetLayer})`
      );
    }
  }
}

if (violations.length > 0) {
  console.error('Pelanggaran module boundary ditemukan:\n' + violations.join('\n'));
  process.exit(1);
}
console.log(`Module boundaries OK (${files.length} berkas library diperiksa).`);
