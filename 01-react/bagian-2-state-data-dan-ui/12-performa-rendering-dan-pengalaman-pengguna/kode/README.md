<!-- File: README.md -->
# Kode Modul 12 · Performa Rendering & Pengalaman Pengguna

Proyek pendamping AntreRapi Console untuk Modul 12 (`Vite 8` + `React 19.3` + `@tanstack/react-virtual 3.15` + Web Worker + `Vitest 5`).

## Prasyarat

- Node.js `>= 26`
- pnpm `>= 10`

## Menjalankan lokal

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
pnpm run build
```

Atau jalankan seluruh pemeriksaan modul sekaligus:

```powershell
pwsh -NoProfile -File .\uji.ps1
```

## Hasil yang diharapkan

- `pnpm run typecheck` dan `pnpm run build` selesai dengan exit code 0 dengan chunk Web Worker ter-bundle oleh Vite 8.
- `pnpm test` lulus 4/4 test pada `test/rendering-perf.test.tsx`.
- `pwsh -NoProfile -File .\uji.ps1` menampilkan `SEMUA LULUS (7/7 pemeriksaan Modul 12 React).`.
