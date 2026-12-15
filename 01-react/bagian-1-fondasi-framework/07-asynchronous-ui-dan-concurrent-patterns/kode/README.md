<!-- File: README.md -->
# Kode Modul 07 · Asynchronous UI & Concurrent Patterns

Proyek pendamping AntreRapi Console untuk Modul 07 (`Vite 8` + `React 19.3` + `Vitest 5`).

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

- `pnpm run typecheck` dan `pnpm run build` selesai dengan exit code 0 tanpa error TypeScript maupun Vite.
- `pnpm test` lulus 3/3 test pada `test/async-concurrent.test.tsx`.
- `pwsh -NoProfile -File .\uji.ps1` menampilkan `SEMUA LULUS (7/7 pemeriksaan Modul 07 React).`.
