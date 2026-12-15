// File: scripts/check-bundle-budget.mjs
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const MAX_GZIP_BYTES = 95 * 1024;
const assetsDir = join(process.cwd(), 'dist', 'assets');
const files = readdirSync(assetsDir).filter((file) => file.endsWith('.js'));

if (files.length === 0) {
  throw new Error('Tidak ditemukan berkas JS hasil build di dist/assets.');
}

let hasViolation = false;
for (const file of files) {
  const buf = readFileSync(join(assetsDir, file));
  const gzipBytes = gzipSync(buf).length;
  const kb = (gzipBytes / 1024).toFixed(2);
  console.log(`Bundle JS ${file}: ${kb} KB gzip (batas ${(MAX_GZIP_BYTES / 1024).toFixed(0)} KB)`);
  if (gzipBytes > MAX_GZIP_BYTES) {
    hasViolation = true;
  }
}

if (hasViolation) {
  console.error('Gagal: ukuran bundle JS melampaui anggaran CI.');
  process.exit(1);
}
console.log('LULUS: seluruh bundle JS memenuhi anggaran ukuran CI.');
