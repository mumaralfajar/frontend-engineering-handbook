# Solusi Latihan 1 · Auditor `package.json` & Detektor Phantom Dependency

## Mengapa solusi ini dirancang demikian

Package manager lama sering menaruh sub-dependency di level akar `node_modules` (hoisting), sehingga kode yang mengimpor paket tanpa mencatatnya di `package.json` terlihat jalan di laptop lokal namun tiba-tiba gagal di server CI atau saat sub-dependency diperbarui. Memeriksa daftar bare import terhadap `dependencies`/`devDependencies` sekaligus memverifikasi toolchain CLI seperti Vite atau TypeScript tidak terselip di `dependencies` produksi mencegah build bengkak dan ketergantungan hantu.

## Cara menguji

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
