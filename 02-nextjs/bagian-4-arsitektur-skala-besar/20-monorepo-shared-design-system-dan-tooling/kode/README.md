# Kode Modul 20 · Monorepo, Shared Design System & Tooling

Workspace pnpm + Turborepo dengan `@nusamarket/contracts`, `@nusamarket/ui`, dan `apps/storefront` (Next.js 16 `transpilePackages`).

## Cara Menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run build
pnpm run typecheck
pnpm test
```

Atau jalankan pemeriksaan menyeluruh:

```powershell
.\uji.ps1
```
