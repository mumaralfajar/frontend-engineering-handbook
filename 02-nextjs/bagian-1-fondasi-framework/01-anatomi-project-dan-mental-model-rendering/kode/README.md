# Kode Modul 01 Next.js — Anatomi Project & Mental Model Rendering

Proyek referensi NusaMarket untuk arsitektur **Server-First** pada **Next.js 16.5.1 App Router** (`src/app`, `next.config.ts`, dan `src/proxy.ts`), memisahkan Server Component default dari pulau interaktif Client Component (`'use client'`).

## Struktur Berkas

- [next.config.ts](next.config.ts) — Konfigurasi Next.js 16.
- [src/proxy.ts](src/proxy.ts) — Konvensi Next.js 16 `proxy()` (menggantikan `middleware.ts`) yang menyuntikkan header `x-nusamarket-region`.
- [src/app/layout.tsx](src/app/layout.tsx) & [src/app/page.tsx](src/app/page.tsx) — Root layout dan halaman katalog Server Component.
- [src/components/interactive-badge.tsx](src/components/interactive-badge.tsx) — Client Component daun untuk interaksi browser.

## Cara Menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run build
pnpm run typecheck
pnpm test
.\uji.ps1
```
