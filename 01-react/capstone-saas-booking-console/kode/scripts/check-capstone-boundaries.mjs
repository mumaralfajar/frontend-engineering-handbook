// File: scripts/check-capstone-boundaries.mjs
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, posix, resolve } from 'node:path';

const SRC_ROOT = resolve(process.cwd(), 'src');

const FORBIDDEN_TARGETS = {
  domain: new Set(['routes', 'components', 'hooks', 'api', 'pwa', 'stores', 'context']),
  schemas: new Set(['routes', 'components', 'hooks', 'api', 'pwa', 'stores', 'context']),
  lib: new Set(['routes', 'components', 'hooks', 'api', 'pwa', 'stores', 'context']),
  config: new Set(['routes', 'components', 'hooks', 'api', 'pwa', 'stores', 'context']),
  api: new Set(['routes', 'components']),
  auth: new Set(['routes', 'components']),
  observability: new Set(['routes', 'components']),
  security: new Set(['routes', 'components']),
  pwa: new Set(['routes', 'components']),
  i18n: new Set(['routes', 'components']),
  ai: new Set(['routes', 'components']),
  components: new Set(['routes']),
};

function walkTsFiles(dir) {
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkTsFiles(full));
    } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
      results.push(full);
    }
  }
  return results;
}

function getLayer(relPosixPath) {
  const parts = relPosixPath.split('/');
  return parts.length > 1 ? parts[0] : 'app';
}

const IMPORT_RE = /\b(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g;
const violations = [];

for (const filePath of walkTsFiles(SRC_ROOT)) {
  const relFromSrc = filePath.slice(SRC_ROOT.length + 1).replace(/\\/g, '/');
  const sourceLayer = getLayer(relFromSrc);
  const disallowed = FORBIDDEN_TARGETS[sourceLayer];
  if (!disallowed) continue;

  const content = readFileSync(filePath, 'utf8');
  for (const match of content.matchAll(IMPORT_RE)) {
    const specifier = match[1];
    if (!specifier.startsWith('.')) continue;
    const resolvedPosix = posix.normalize(posix.join(dirname(relFromSrc), specifier));
    const targetLayer = getLayer(resolvedPosix);
    if (disallowed.has(targetLayer)) {
      violations.push(`${relFromSrc} (layer '${sourceLayer}') tidak boleh mengimpor '${specifier}' (layer '${targetLayer}')`);
    }
  }
}

if (violations.length > 0) {
  console.error('Pelanggaran batas layer FSD terdeteksi:');
  for (const v of violations) {
    console.error(`  - ${v}`);
  }
  process.exit(1);
}

console.log('LULUS lint:boundaries — seluruh batas layer FSD Capstone terpenuhi (0 pelanggaran).');
