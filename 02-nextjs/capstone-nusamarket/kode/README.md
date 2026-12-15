# Kode Capstone NusaMarket (Next.js 16) · Milestone M1–M3

Implementasi bertahap aplikasi **NusaMarket** (`nusamarket.test`) menggunakan **Next.js 16.5.1**, **React 19.3.1**, **Zustand 5.1.0**, **Zod 4.6.7**, **MSW 3**, dan **Playwright 1.66**.

## Cakupan Milestone

- **M1 (Bagian I):** Katalog `/products` + editorial `/articles/[slug]` SSR, filter `searchParams`, `<Suspense>` + `loading.tsx`, Server Action keranjang (`BR-01`, `BR-02`), dan isolasi DAL `"server-only"` (`BR-04`).
- **M2 (Bagian II):** Cache Components (`cacheComponents: true`, `"use cache"`, `cacheTag`, `updateTag`), optimasi media `next/image` (`priority`, `sizes`, zero CLS) + `next/font/google`, checkout QRIS idempoten (`BR-03`), dan SSE Route Handler (`ReadableStream`).
- **M3 (Bagian III):** `src/proxy.ts` (CSP cryptographic nonce + redirect `/account`), verifikasi ulang sesi di `session-dal.ts` + UU PDP email masking, `error.tsx` / `global-error.tsx` / `not-found.tsx`, `src/instrumentation.ts` (`register` + `onRequestError`), test MSW 3, dan Playwright E2E melawan `next build && next start`.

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
