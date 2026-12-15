// File: scripts/check-boundaries.mjs
import fs from 'node:fs';
import path from 'node:path';

export function checkBoundaryViolation(relPath, content) {
  const normalized = relPath.replace(/\\/g, '/');
  const violations = [];
  const isClient = /^['"]use client['"]/m.test(content);

  if (normalized.startsWith('src/entities/') && /from\s+['"][^'"]*features\//.test(content)) {
    violations.push(`${normalized}: entities/ dilarang meng-import features/.`);
  }
  if (isClient && /from\s+['"][^'"]*server\/dal\//.test(content)) {
    violations.push(`${normalized}: file 'use client' dilarang meng-import server/dal/.`);
  }
  return violations;
}

function walk(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const root = process.cwd();
  const srcFiles = walk(path.join(root, 'src'));
  const allViolations = [];
  for (const abs of srcFiles) {
    const rel = path.relative(root, abs);
    const content = fs.readFileSync(abs, 'utf8');
    allViolations.push(...checkBoundaryViolation(rel, content));
  }
  if (allViolations.length > 0) {
    console.error(allViolations.join('\n'));
    process.exit(1);
  }
  console.log(`Boundary check lulus (${srcFiles.length} berkas src/ bersih).`);
}
