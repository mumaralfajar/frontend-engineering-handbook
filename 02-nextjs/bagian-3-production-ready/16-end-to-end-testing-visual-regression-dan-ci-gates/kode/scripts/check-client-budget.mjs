// File: scripts/check-client-budget.mjs
import fs from 'node:fs';
import path from 'node:path';

const chunksDir = path.resolve(process.cwd(), '.next', 'static', 'chunks');
if (!fs.existsSync(chunksDir)) {
  console.error('Folder .next/static/chunks belum ada. Jalankan pnpm run build lebih dulu.');
  process.exit(1);
}

let totalBytes = 0;
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith('.js')) totalBytes += fs.statSync(full).size;
  }
}
walk(chunksDir);

const totalKb = Math.round((totalBytes / 1024) * 10) / 10;
const maxKb = Number(process.env['BUDGET_KB'] ?? 1024);
console.log(`Client JS chunks total: ${totalKb} KB (budget: ${maxKb} KB)`);
if (totalKb > maxKb) {
  console.error(`Melebihi budget Client JS: ${totalKb} KB > ${maxKb} KB`);
  process.exit(1);
}
