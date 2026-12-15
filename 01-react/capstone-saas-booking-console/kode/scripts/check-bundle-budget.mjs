// File: scripts/check-bundle-budget.mjs
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const MAX_TOTAL_JS_GZIP_BYTES = 240 * 1024;
const MAX_TOTAL_CSS_GZIP_BYTES = 25 * 1024;

const assetsDir = join(process.cwd(), 'dist', 'assets');
const assetFiles = readdirSync(assetsDir);
const jsFiles = assetFiles.filter((file) => file.endsWith('.js'));
const cssFiles = assetFiles.filter((file) => file.endsWith('.css'));

if (jsFiles.length === 0) {
  throw new Error('Tidak ditemukan berkas JS hasil build di dist/assets.');
}

let totalJsGzip = 0;
let totalCssGzip = 0;

for (const file of jsFiles) {
  totalJsGzip += gzipSync(readFileSync(join(assetsDir, file))).length;
}
for (const file of cssFiles) {
  totalCssGzip += gzipSync(readFileSync(join(assetsDir, file))).length;
}

console.log(
  `Capstone M3 Bundle · Total JS: ${(totalJsGzip / 1024).toFixed(2)} KB gzip (batas ${(MAX_TOTAL_JS_GZIP_BYTES / 1024).toFixed(0)} KB) | Total CSS: ${(totalCssGzip / 1024).toFixed(2)} KB gzip (batas ${(MAX_TOTAL_CSS_GZIP_BYTES / 1024).toFixed(0)} KB)`,
);

if (totalJsGzip > MAX_TOTAL_JS_GZIP_BYTES || totalCssGzip > MAX_TOTAL_CSS_GZIP_BYTES) {
  console.error('Gagal: ukuran bundle Capstone M3 melampaui anggaran CI.');
  process.exit(1);
}
console.log('LULUS: bundle Capstone M3 memenuhi anggaran ukuran CI.');
