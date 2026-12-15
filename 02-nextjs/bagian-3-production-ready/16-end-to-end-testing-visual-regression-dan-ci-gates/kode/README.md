# Kode Modul 16 · End-to-End Testing, Visual Regression & CI Gates

Demo Playwright E2E melawan `next build && next start`, pemeriksaan header `proxy.ts`, status SSR `200`/`404`, serta skrip budget Client JS (`scripts/check-client-budget.mjs`).

## Cara Menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run build
pnpm run budget
pnpm run typecheck
pnpm test
```

Atau jalankan pemeriksaan menyeluruh:

```powershell
.\uji.ps1
```
