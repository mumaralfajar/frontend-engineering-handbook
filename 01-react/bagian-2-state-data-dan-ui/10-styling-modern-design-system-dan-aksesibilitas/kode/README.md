<!-- File: README.md -->
# Kode Modul 10 · Styling Modern, Design System & Aksesibilitas

Proyek pendamping AntreRapi Console untuk Modul 10 (`Vite 8` + `React 19.3` + `Tailwind CSS 4.3` + `Radix UI Dialog` + `cva` + `Vitest 5`).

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

- `pnpm run typecheck` dan `pnpm run build` selesai dengan exit code 0 dengan CSS Tailwind v4 ter-compile.
- `pnpm test` lulus 3/3 test pada `test/design-system-a11y.test.tsx`.
- `pwsh -NoProfile -File .\uji.ps1` menampilkan `SEMUA LULUS (7/7 pemeriksaan Modul 10 React).`.
