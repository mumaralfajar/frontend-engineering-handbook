<!-- File: README.md -->
# Kode Modul 06 · Forms & Validasi Kompleks

Proyek pendamping AntreRapi Console untuk Modul 06 (`Vite 8` + `React 19.3` + `React Hook Form 7` + `Zod 4` + `Vitest 5`).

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
- `pnpm test` lulus 3/3 test pada `test/forms-validation.test.tsx`.
- `pwsh -NoProfile -File .\uji.ps1` menampilkan `SEMUA LULUS (7/7 pemeriksaan Modul 06 React).`.
