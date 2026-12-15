<!-- File: README.md -->
# Kode Capstone · SaaS Booking Console (AntreRapi) · M1–M5

Implementasi lengkap **Milestone M1–M5** untuk konsol operasional multi-tenant **AntreRapi** (`PT Antre Rapi Nusantara`), mencakup React 19.3, React Router v8, React Hook Form + Zod 4, TanStack Query 5, Zustand 5, Tailwind CSS 4.3, Radix UI, OIDC PKCE + Single-Flight Refresh, RBAC/ABAC + DOMPurify + UU PDP, `react-error-boundary`, hidden source maps, W3C `traceparent`, Playwright 1.66 + `@axe-core/playwright`, batas layer FSD (`pnpm run lint:boundaries`), multi-stage Dockerfile Nginx non-root + `env.js` runtime configuration, `manifest.webmanifest` PWA + antrean check-in offline IndexedDB, i18n ID/EN + format IDR/WIB-WITA-WIT, asisten jadwal streaming AI (`ReadableStream`) + preview tool call, serta Bundle Budget CI Gate.

## Prasyarat

- Node.js `>= 26`
- pnpm `>= 10`
- Opsional: Docker Desktop (`infra/` profile `auth` untuk Keycloak lokal Modul 13+)

## Menjalankan dan menguji

```powershell
pnpm install --frozen-lockfile
pnpm dev
pnpm run lint:boundaries
pnpm run typecheck
pnpm run build
pnpm run budget
pnpm test
```

Suite E2E Playwright opsional (jalankan `--update-snapshots` pada run pertama jika menambahkan visual snapshot):

```powershell
pnpm exec playwright install chromium
pnpm run test:e2e
```

Atau jalankan pemeriksaan penuh sekaligus:

```powershell
pwsh -NoProfile -File .\uji.ps1
```

## Hasil yang diharapkan

- `pnpm run lint:boundaries`, `pnpm run typecheck`, `pnpm run build`, `pnpm run budget`, dan `pnpm test` (suite M1–M5) seluruhnya lulus tanpa error maupun warning React.
- `pwsh -NoProfile -File .\uji.ps1` menampilkan `SEMUA LULUS (7/7 pemeriksaan Capstone M1-M5).`.
