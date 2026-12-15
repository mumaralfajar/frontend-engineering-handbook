// File: scripts/check-fsd-boundaries.mjs
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';

const LAYER_RANK = {
  shared: 0,
  entities: 1,
  features: 2,
  widgets: 3,
  pages: 4,
  app: 5,
};

const srcDir = resolve(process.cwd(), 'src');

function walk(dir, out = []) {
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const full = resolve(dir, ent.name);
    if (ent.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(ent.name)) out.push(full);
  }
  return out;
}

function parseLocation(absPath) {
  const rel = relative(srcDir, absPath).replace(/\\/g, '/');
  const parts = rel.split('/');
  const layer = parts[0];
  if (!(layer in LAYER_RANK)) return null;
  return {
    rel,
    layer,
    slice: layer === 'app' ? 'app' : (parts[1] ?? ''),
    subpath: layer === 'app' ? parts.slice(1) : parts.slice(2),
  };
}

const files = walk(srcDir);
const violations = [];
const importRe = /from\s+['"](\.[^'"]+)['"]/g;

for (const file of files) {
  const fromLoc = parseLocation(file);
  if (!fromLoc) continue;

  const content = readFileSync(file, 'utf8');
  let m;
  while ((m = importRe.exec(content)) !== null) {
    const targetAbs = resolve(dirname(file), m[1]);
    const toLoc = parseLocation(targetAbs);
    if (!toLoc) continue;

    // Sama layer & sama slice -> import internal diperbolehkan
    if (fromLoc.layer === toLoc.layer && fromLoc.slice === toLoc.slice) {
      continue;
    }

    if (LAYER_RANK[toLoc.layer] > LAYER_RANK[fromLoc.layer]) {
      violations.push(`${fromLoc.rel}: ${fromLoc.layer} tidak boleh meng-import ${toLoc.layer} (${toLoc.rel})`);
    } else if (fromLoc.layer === toLoc.layer && fromLoc.layer !== 'shared') {
      violations.push(`${fromLoc.rel}: cross-slice import terlarang pada layer ${fromLoc.layer} -> ${toLoc.rel}`);
    } else if (
      toLoc.layer !== 'shared' &&
      toLoc.subpath.length > 0 &&
      !(toLoc.subpath.length === 1 && toLoc.subpath[0] === 'index.ts')
    ) {
      violations.push(`${fromLoc.rel}: deep import terlarang (${toLoc.rel}), wajib lewat ${toLoc.layer}/${toLoc.slice}/index.ts`);
    }
  }
}

if (violations.length > 0) {
  console.error('Pelanggaran boundary FSD ditemukan:\n' + violations.join('\n'));
  process.exit(1);
}
console.log(`LULUS: ${files.length} berkas src/ mematuhi arah layer & Public API FSD.`);
