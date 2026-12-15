# Kode Capstone · NusaMarket (Next.js 16 App Router) · Milestone M1

Implementasi **Milestone M1** untuk platform consumer e-commerce & editorial **NusaMarket** (`PT Nusa Niaga Digital`, `nusamarket.test`), mencakup Server-First App Router (`src/app/products`, `src/app/articles/[slug]`), isolasi Data Access Layer `"server-only"` (`BR-04`), nominal integer IDR (`BR-02`), serta Server Actions tervalidasi Zod 4 + `useActionState` (`BR-01`).

## Menjalankan dan Menguji

```powershell
pnpm install --frozen-lockfile
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```
