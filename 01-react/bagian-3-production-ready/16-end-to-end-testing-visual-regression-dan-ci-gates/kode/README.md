<!-- File: README.md -->
# Kode Modul 16 · End-to-End Testing, Visual Regression & CI Gates

Proyek pendamping AntreRapi Console untuk Modul 16 (Vite 8 + React 19.3 + Playwright 1.66 + @axe-core/playwright + Bundle Budget CI Gate + Vitest 5).

## Prasyarat

- Node.js `>= 26`
- pnpm `>= 10`

## Versi dependency

| Paket | Versi terpasang | Peran |
|---|---|---|
| `@playwright/test` | `1.66.0` | Runner E2E, POM, `route.fulfill`, dan visual snapshot |
| `@axe-core/playwright` | `4.14.1` | Audit aksesibilitas browser penuh pada skenario E2E |
| `react` / `react-dom` | `19.3.1` | Runtime UI |
| `typescript` / `vite` / `vitest` | `7.0.2` / `8.4.2` / `5.1.2` | Tooling, bundler, dan test runner |

## Menjalankan lokal

```powershell
pnpm install --frozen-lockfile
pnpm dev
pnpm run typecheck
pnpm run build
pnpm run budget
pnpm test
```

Untuk menjalankan suite E2E Playwright browser penuh secara opsional (jalankan `--update-snapshots` pada run pertama untuk membuat baseline visual OS lokal):

```powershell
pnpm exec playwright install chromium
pnpm exec playwright test --update-snapshots
pnpm run test:e2e
```

Atau jalankan seluruh pemeriksaan modul sekaligus:

```powershell
pwsh -NoProfile -File .\uji.ps1
```

## Hasil yang diharapkan

- `pnpm run typecheck`, `pnpm run build`, `pnpm run budget`, dan `pnpm test` selesai dengan exit code 0.
- `pwsh -NoProfile -File .\uji.ps1` menampilkan `SEMUA LULUS (7/7 pemeriksaan Modul 16 React).`.
