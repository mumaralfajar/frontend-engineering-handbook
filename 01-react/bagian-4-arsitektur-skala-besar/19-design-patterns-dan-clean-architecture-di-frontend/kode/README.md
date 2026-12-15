<!-- File: README.md -->
# Kode Modul 19 · Design Patterns & Clean Architecture di Frontend

Proyek pendamping AntreRapi Console untuk Modul 19 (Vite 8 + React 19.3 + Adapter/ACL + Strategy + Command Undo/Redo + Facade Hook + Vitest 5).

## Prasyarat

- Node.js `>= 26`
- pnpm `>= 10`

## Versi dependency

| Paket | Versi terpasang | Peran |
|---|---|---|
| `react` / `react-dom` | `19.3.1` | Runtime UI |
| `@testing-library/react` / `user-event` | `16.3.3` / `14.6.15` | Pengujian interaksi Facade + Command Undo/Redo |
| `jsdom` | `31.3.0` | DOM test environment |
| `typescript` / `vite` / `vitest` | `7.0.2` / `8.4.2` / `5.1.2` | Tooling, bundler, dan test runner |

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

- `pnpm run typecheck` dan `pnpm run build` selesai dengan exit code 0.
- `pnpm test` lulus 3/3 test pada `test/design-patterns.test.tsx`.
- `pwsh -NoProfile -File .\uji.ps1` menampilkan `SEMUA LULUS (7/7 pemeriksaan Modul 19 React).`.
