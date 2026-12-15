# Kode Capstone NusaMarket (Next.js 16) · Milestone M1–M2

Implementasi bertahap aplikasi **NusaMarket** (`nusamarket.test`) menggunakan **Next.js 16.5.1**, **React 19.3.1**, **Zustand 5.1.0**, **Zod 4.6.7**, dan `server-only`.

## Cakupan Milestone

- **M1 (Bagian I):** Katalog `/products` + editorial `/articles/[slug]` SSR, filter `searchParams`, `<Suspense>` + `loading.tsx`, Server Action keranjang (`BR-01`, `BR-02`), dan isolasi DAL `"server-only"` (`BR-04`).
- **M2 (Bagian II):** Cache Components (`cacheComponents: true`, `"use cache"`, `cacheTag`, `updateTag`), optimasi media `next/image` (`priority`, `sizes`, zero CLS) + `next/font/google`, checkout QRIS idempoten (`BR-03`) dengan Zustand per-tree + FSM, dan SSE Route Handler (`ReadableStream`).

## Cara Menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run build
pnpm run typecheck
pnpm test
```

Atau jalankan seluruh verifikasi capstone:

```powershell
.\uji.ps1
```
