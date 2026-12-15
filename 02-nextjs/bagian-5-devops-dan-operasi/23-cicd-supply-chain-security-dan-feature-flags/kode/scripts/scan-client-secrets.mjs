// File: scripts/scan-client-secrets.mjs
import fs from 'node:fs';
import path from 'node:path';

const staticDir = path.resolve(process.cwd(), '.next', 'static');
if (!fs.existsSync(staticDir)) {
  console.log('Lewati scan: direktori .next/static belum ada.');
  process.exit(0);
}

const secretRegex = /(sk_live_[A-Za-z0-9]{10,}|-----BEGIN (?:RSA |EC )?PRIVATE KEY-----)/;
const stack = [staticDir];
const violations = [];

while (stack.length > 0) {
  const dir = stack.pop();
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      stack.push(full);
    } else if (/\.(js|css|json)$/.test(entry.name)) {
      const text = fs.readFileSync(full, 'utf8');
      if (secretRegex.test(text)) {
        violations.push(full);
      }
    }
  }
}

if (violations.length > 0) {
  console.error('Kebocoran secret terdeteksi di bundel klien:', violations);
  process.exit(1);
}

console.log('Aman: tidak ditemukan pola secret di .next/static.');
