// File: scripts/check-boundaries.mjs
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.cwd(), 'src');
const violations = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      const rel = path.relative(root, full).replace(/\\/g, '/');
      const content = fs.readFileSync(full, 'utf8');
      const isClient = /^['"]use client['"]/m.test(content);

      if (rel.startsWith('entities/') && /from\s+['"][^'"]*(?:features|app|server)\//.test(content)) {
        violations.push(`${rel}: entities/ tidak boleh mengimpor features/, app/, atau server/.`);
      }
      if (rel.startsWith('features/') && /from\s+['"][^'"]*(?:app|server)\//.test(content)) {
        violations.push(`${rel}: features/ tidak boleh mengimpor app/ atau server/.`);
      }
      if (isClient && /^(?!\s*import\s+type\b).*from\s+['"][^'"]*server\//m.test(content)) {
        violations.push(`${rel}: Client Component tidak boleh mengimpor server/.`);
      }
    }
  }
}

walk(root);

if (violations.length > 0) {
  console.error('Pelanggaran boundary arsitektur:\n' + violations.join('\n'));
  process.exit(1);
}

console.log('LULUS: Boundary FSD/DAL (app -> features -> entities -> server/dal) bersih.');
