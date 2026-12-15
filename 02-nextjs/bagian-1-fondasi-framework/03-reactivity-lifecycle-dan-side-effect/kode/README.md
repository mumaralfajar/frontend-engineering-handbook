# Kode Modul 03 Next.js — Reactivity, Lifecycle & Side Effect

Proyek referensi NusaMarket untuk memindahkan fetch awal dari `useEffect` ke Server Component berbasis `searchParams`, mengisolasi tombol filter di pulau `'use client'`, serta menjadwalkan tugas pasca-response dengan pola `after()`.

## Struktur Berkas

- [src/app/page.tsx](src/app/page.tsx) — Server Component yang membaca `searchParams` asinkron di server.
- [src/components/url-category-filter.tsx](src/components/url-category-filter.tsx) — Daun `'use client'` untuk kontrol filter kategori.
- [src/server/post-response.ts](src/server/post-response.ts) — Penjadwalan audit pencarian pasca-response tanpa memblokir TTFB.

## Cara Menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run build
pnpm run typecheck
pnpm test
.\uji.ps1
```
