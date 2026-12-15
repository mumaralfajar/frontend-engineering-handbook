# Kode Modul 04 Next.js — Dependency Sharing & Code Reuse

Proyek referensi NusaMarket untuk mengisolasi Data Access Layer dengan `"server-only"`, melakukan deduplikasi query per HTTP request memakai `React.cache()`, serta membatasi Context Provider pada subtree Client tanpa memblokir SSR halaman.

## Struktur Berkas

- [src/server/product-dal.ts](src/server/product-dal.ts) — DAL bertanda `'server-only'` dengan `React.cache()` dan penyaringan field sensitif `supplierCostIdr` (`BR-04`).
- [src/components/cart-provider.tsx](src/components/cart-provider.tsx) — Client Context Provider yang tetap menjaga children Server dapat di-SSR.
- [test/server-only-mock.ts](test/server-only-mock.ts) & [vitest.config.ts](vitest.config.ts) — Alias test runner untuk paket `server-only`.

## Cara Menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run build
pnpm run typecheck
pnpm test
.\uji.ps1
```
