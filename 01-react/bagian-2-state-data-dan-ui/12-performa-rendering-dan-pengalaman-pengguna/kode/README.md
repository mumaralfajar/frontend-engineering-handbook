<!-- File: README.md -->
# Kode Modul 12 · Performa Rendering, Virtualization & Web Worker

Proyek pendamping AntreRapi Console untuk Modul 12 (Vite 8 + React 19.3 + TanStack Virtual 3 + Web Worker + Vitest 5).

## Prasyarat

- Node.js `>= 26`
- pnpm `>= 10`

## Versi dependency

| Paket | Versi terpasang | Peran |
|---|---|---|
| `@tanstack/react-virtual` | `3.15.0` | Virtualisasi daftar ribuan baris |
| `react` / `react-dom` | `19.3.1` | Runtime UI (`memo`, `useMemo`, `useCallback`) |
| `typescript` | `7.0.2` | Typechecking strict |
| `vite` | `8.4.2` | Dev server & bundler production |
| `vitest` | `5.1.2` | Test runner |

## Menjalankan lokal

```powershell
pnpm install --frozen-lockfile
pnpm dev
pnpm run typecheck
pnpm test
pnpm run build
```

Atau jalankan seluruh pemeriksaan modul sekaligus:

```powershell
pwsh -NoProfile -File .\uji.ps1
```

## Hasil yang diharapkan

- `pnpm run typecheck` dan `pnpm run build` selesai dengan exit code 0 dengan chunk worker terpisah.
- `pnpm test` lulus 4/4 test pada `test/rendering-perf.test.tsx`.
- `pwsh -NoProfile -File .\uji.ps1` menampilkan `SEMUA LULUS (7/7 pemeriksaan Modul 12 React).`.
