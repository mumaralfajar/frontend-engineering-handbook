# Solusi Latihan 3 · Code Splitting & Tree-Shaking di Vite 8 (Rolldown)

## Mengapa solusi ini dirancang demikian

Menggabungkan seluruh fitur berat (ekspor PDF, grafik analitik, editor teks) ke dalam satu entrypoint menghukum pengguna awal dengan ukuran bundle membengkak. Menggunakan dynamic `import('./feature-chunk.ts')` memerintahkan Vite 8 + Rolldown memecah modul berat menjadi berkas chunk terpisah yang baru diunduh saat pengguna mengklik tombol, sementara ekspor tak terpakai di `src/dead-module.ts` dibuang otomatis melalui analisis statis ESM (tree-shaking).

## Cara menguji

```powershell
pnpm install
pnpm run typecheck
pnpm run build
pnpm test
```
