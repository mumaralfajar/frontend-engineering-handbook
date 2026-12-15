// File: scripts/check-bundle-budget.mjs
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const MAX_CHUNK_JS_GZIP_BYTES = 95 * 1024;
const MAX_TOTAL_JS_GZIP_BYTES = 120 * 1024;
const MAX_TOTAL_CSS_GZIP_BYTES = 25 * 1024;

const assetsDir = join(process.cwd(), 'dist', 'assets');
const assetFiles = readdirSync(assetsDir);
const jsFiles = assetFiles.filter((file) => file.endsWith('.js'));
const cssFiles = assetFiles.filter((file) => file.endsWith('.css'));

if (jsFiles.length === 0) {
  throw new Error('Tidak ditemukan berkas JS hasil build di dist/assets.');
}

let hasViolation = false;
let totalJsGzip = 0;
let totalCssGzip = 0;

for (const file of jsFiles) {
  const gzipBytes = gzipSync(readFileSync(join(assetsDir, file))).length;
  totalJsGzip += gzipBytes;
  console.log(
    `Bundle JS ${file}: ${(gzipBytes / 1024).toFixed(2)} KB gzip (batas ${(MAX_CHUNK_JS_GZIP_BYTES / 1024).toFixed(0)} KB)`,
  );
  if (gzipBytes > MAX_CHUNK_JS_GZIP_BYTES) {
    hasViolation = true;
  }
}

for (const file of cssFiles) {
  const gzipBytes = gzipSync(readFileSync(join(assetsDir, file))).length;
  totalCssGzip += gzipBytes;
}

console.log(
  `Total JS: ${(totalJsGzip / 1024).toFixed(2)} KB gzip (batas ${(MAX_TOTAL_JS_GZIP_BYTES / 1024).toFixed(0)} KB) | Total CSS: ${(totalCssGzip / 1024).toFixed(2)} KB gzip (batas ${(MAX_TOTAL_CSS_GZIP_BYTES / 1024).toFixed(0)} KB)`,
);

if (totalJsGzip > MAX_TOTAL_JS_GZIP_BYTES || totalCssGzip > MAX_TOTAL_CSS_GZIP_BYTES) {
  hasViolation = true;
}

if (hasViolation) {
  console.error('Gagal: ukuran bundle melampaui anggaran CI.');
  process.exit(1);
}
console.log('LULUS: seluruh bundle JS & CSS memenuhi anggaran ukuran CI.');
