# Kode Modul 05 Next.js — Routing & Navigasi App Router

Proyek referensi NusaMarket untuk file-based routing Next.js 16 App Router: `layout.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx`, route group `(editorial)`, dynamic segments dengan `async params`, serta helper canonical URL (`BR-05`).

## Struktur Berkas

- [src/app/layout.tsx](src/app/layout.tsx), [src/app/loading.tsx](src/app/loading.tsx), [src/app/error.tsx](src/app/error.tsx), [src/app/not-found.tsx](src/app/not-found.tsx) — Konvensi segmen App Router.
- `src/app/(editorial)/articles/[slug]/page.tsx` & [src/app/products/[slug]/page.tsx](src/app/products/[slug]/page.tsx) — Dynamic routes Next.js 16 (`params: Promise<{ slug: string }>`).
- [src/lib/route-utils.ts](src/lib/route-utils.ts) — Builder canonical URL yang menyaring `utm_*` dan `sort` (`BR-05`).

## Cara Menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run build
pnpm run typecheck
pnpm test
.\uji.ps1
```
