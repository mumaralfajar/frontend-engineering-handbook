<!-- File: README.md -->
# Solusi Latihan 1 · Evaluator Bundle Budget CI Gate

Memeriksa daftar ukuran chunk JS/CSS terkompresi gzip terhadap batas anggaran CI dan melaporkan berkas yang melampaui batas.

Mengapa pola ini dipakai: tanpa gate ukuran bundle otomatis di CI, penambahan dependency besar tidak sengaja akan langsung menurunkan metrik LCP pengguna mobile.

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
