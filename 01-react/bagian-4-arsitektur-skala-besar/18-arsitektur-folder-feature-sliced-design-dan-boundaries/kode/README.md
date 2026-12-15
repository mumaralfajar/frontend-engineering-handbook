<!-- File: README.md -->
# Kode Modul 18 · Arsitektur Folder, Feature-Sliced Design & Boundaries

Proyek pendamping AntreRapi Console untuk Modul 18 (Vite 8 + React 19.3 + Struktur FSD `app/pages/widgets/features/entities/shared` + Linter Boundary Statis + Vitest 5).

## Prasyarat

- Node.js `>= 26`
- pnpm `>= 10`

## Versi dependency

| Paket | Versi terpasang | Peran |
|---|---|---|
| `react` / `react-dom` | `19.3.1` | Runtime UI berlapis FSD |
| `@testing-library/react` / `user-event` | `16.3.3` / `14.6.15` | Pengujian integrasi komponen FSD |
| `jsdom` | `31.3.0` | DOM test environment |
| `typescript` / `vite` / `vitest` | `7.0.2` / `8.4.2` / `5.1.2` | Tooling, bundler, dan test runner |

## Menjalankan lokal

```powershell
pnpm install --frozen-lockfile
pnpm dev
pnpm run typecheck
pnpm run lint:boundaries
pnpm test
pnpm run build
```

Atau jalankan seluruh pemeriksaan modul sekaligus:

```powershell
pwsh -NoProfile -File .\uji.ps1
```

## Hasil yang diharapkan

- `pnpm run typecheck`, `pnpm run lint:boundaries`, dan `pnpm run build` selesai dengan exit code 0.
- `pnpm test` lulus 3/3 test pada `test/fsd-boundaries.test.tsx`.
- `pwsh -NoProfile -File .\uji.ps1` menampilkan `SEMUA LULUS (7/7 pemeriksaan Modul 18 React).`.
