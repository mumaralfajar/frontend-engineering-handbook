# Kode Modul 07 Next.js — Asynchronous UI & Concurrent Patterns

Proyek referensi NusaMarket untuk Streaming SSR bertahap dengan `<Suspense>`, parallel data fetching menggunakan `Promise.all` (mencegah request waterfall), dan pola meneruskan `Promise` dari Server Component ke Client Component lalu membacanya dengan `React.use()`.

## Struktur Berkas

- [src/lib/parallel-fetch.ts](src/lib/parallel-fetch.ts) — Loader paralel `Promise.all` untuk katalog dan editorial.
- [src/components/reviews-stream.tsx](src/components/reviews-stream.tsx) — Client Component yang membuka Promise ulasan via `React.use()`.
- [src/app/page.tsx](src/app/page.tsx) — Server Component yang membungkus stream ulasan dengan `<Suspense>`.

## Cara Menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run build
pnpm run typecheck
pnpm test
.\uji.ps1
```
