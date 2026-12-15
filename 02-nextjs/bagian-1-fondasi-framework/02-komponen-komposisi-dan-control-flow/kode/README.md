# Kode Modul 02 Next.js — Komponen, Komposisi & Control Flow

Proyek referensi NusaMarket untuk pola komposisi Server Component ke dalam Client Component melalui prop `children` (`FilterDrawer` + `ProductCardList`), boundary `<Suspense>`, dan validasi serialisasi props Server → Client.

## Struktur Berkas

- [src/app/page.tsx](src/app/page.tsx) — Halaman Server Component yang menyisipkan Server JSX ke dalam Client Component via `children`.
- [src/components/filter-drawer.tsx](src/components/filter-drawer.tsx) — Client Component wrapper (`'use client'`) tanpa memaksa children ikut menjadi client bundle.
- [src/components/product-card-list.tsx](src/components/product-card-list.tsx) — Server Component daftar produk beserta conditional empty-state & `key`.
- [src/lib/serialization-guard.ts](src/lib/serialization-guard.ts) — Guard serialisasi props lintas batas jaringan Server → Client.

## Cara Menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run build
pnpm run typecheck
pnpm test
.\uji.ps1
```
