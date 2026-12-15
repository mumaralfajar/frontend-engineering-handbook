<!-- File: README.md -->
# Kode Modul 15 · Testing Piramida: Unit, Komponen & Integrasi

Proyek pendamping AntreRapi Console untuk Modul 15 (Vite 8 + React 19.3 + Vitest 5 + Testing Library + MSW 3 + axe-core 4).

## Prasyarat

- Node.js `>= 26`
- pnpm `>= 10`

## Versi dependency

| Paket | Versi terpasang | Peran |
|---|---|---|
| `@tanstack/react-query` | `5.108.7` | Integrasi cache server state di komponen |
| `react` / `react-dom` | `19.3.1` | Runtime UI |
| `@testing-library/react` / `user-event` | `16.3.3` / `14.6.15` | Query aksesibel & simulasi interaksi pengguna |
| `msw` | `3.0.11` | Mock API deterministik & override `server.use` |
| `axe-core` / `jsdom` | `4.14.1` / `31.3.0` | Audit aksesibilitas DOM otomatis |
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

> **Catatan:** Endpoint `https://api.antrerapi.test` diintersep oleh `msw/node` selama eksekusi `pnpm test`, sehingga mode dev browser tanpa backend memerlukan MSW browser worker opsional atau API lokal.

## Hasil yang diharapkan

- `pnpm run typecheck` dan `pnpm run build` selesai dengan exit code 0.
- `pnpm test` lulus 4/4 test pada `test/testing-pyramid.test.tsx`.
- `pwsh -NoProfile -File .\uji.ps1` menampilkan `SEMUA LULUS (7/7 pemeriksaan Modul 15 React).`.
