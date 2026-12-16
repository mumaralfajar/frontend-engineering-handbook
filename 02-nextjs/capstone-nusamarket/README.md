# Capstone · Consumer E-Commerce & Editorial (NusaMarket)

> Track Next.js (TypeScript 7 · App Router) · Spesifikasi produk dan teknis · Dibangun bertahap dalam 5 milestone (±60 jam)

Dokumen ini adalah spesifikasi capstone track Next.js 16 App Router. Setiap modul Bagian I–VI punya bagian **Checkpoint capstone** yang merujuk ke milestone dan aturan bisnis (`BR-xx`) di sini. Capstone berjalan mandiri secara lokal memakai mock catalog + SQLite/PostgreSQL opsional (`infra/`).

| Milestone | Dikerjakan setelah | Modul terkait | Estimasi | Fokus |
|---|---|---|---|---|
| M1 | Bagian I | 01–07 | 10 jam | Katalog & detail produk/editorial SSR, filter searchParams, Server Actions keranjang, nested Suspense |
| M2 | Bagian II | 08–12 | 12 jam | Cache Components (`"use cache"` & `cacheTag`), checkout bertahap & QRIS sandbox, `next/image`, SSE status order |
| M3 | Bagian III | 13–17 | 14 jam | Auth BFF + `proxy.ts`, verifikasi ulang di DAL, CSP nonce, Vitest/MSW + Playwright melawan `next start`, OTel |
| M4 | Bagian IV–V | 18–24 | 12 jam | Turborepo `transpilePackages` + DAL modular, Docker `output: "standalone"` non-root, CDN caching & PWA Serwist |
| M5 | Bagian VI | 25–30 | 12 jam | `next-intl` `[locale]`, Technical SEO & dynamic OpenGraph, PostgreSQL full-stack checkout, asisten belanja AI |

> [!NOTE]
> Milestone **M1–M5 (Final)** sudah terimplementasi lengkap di [`kode/`](kode/README.md) (`next@16.5.1`, `react@19.3.1`, `zustand@5.1.0`, `server-only@0.0.1`, `zod@4.6.7`, `msw@3.0.11`, `@playwright/test@1.66.0`, `vitest@5.1.2`, `@nusamarket/contracts`, `@nusamarket/ui`). Seluruh acceptance criteria M1–M5 telah terverifikasi.

---

## 1. Ringkasan dan latar belakang bisnis

**PT Nusa Niaga Digital** (perusahaan fiktif) mengelola **NusaMarket**, platform consumer e-commerce produk lokal kurasi dan majalah editorial ulasan (`nusamarket.test`).

Kebutuhan teknis yang menjadikan **Next.js 16 App Router** tepat untuk domain ini:

- Halaman kategori, detail produk, dan artikel ulasan harus terindeks maksimal oleh mesin pencari, memuat gambar produk utama (LCP) dengan instan, dan langsung menampilkan cuplikan rich preview (OpenGraph) saat tautan dibagikan ke WhatsApp/sosial media.
- Keranjang belanja, promo flash-sale real-time, dan proses checkout QRIS harus tetap responsif tanpa mengekspos API key gateway pembayaran maupun memindahkan validasi harga/stok ke browser.
- Perubahan stok atau harga dari sistem admin harus segera merefleksikan pembatalan cache terarah lewat tag (`revalidateTag` / `updateTag`) tanpa mem-build ulang seluruh situs.

---

## 2. Tujuan belajar capstone

1. Merancang aplikasi web Server-First yang menjaga Client JavaScript bundle tetap ramping dengan menempatkan `"use client"` hanya di pulau interaktif.
2. Menguasai strategi caching modern Next.js 16: Cache Components (`"use cache"`), Partial Prerendering (PPR), dan CDN headers.
3. Membangun mutasi checkout aman memakai Server Actions dan Route Handlers BFF dengan Data Access Layer (`server-only`).
4. Menerapkan pertahanan berlapis pada arsitektur Server/Client (`proxy.ts` + validasi sesi di setiap DAL/Action, CSP nonce dinamis, CSRF protection).
5. Mengukur dan menguji aplikasi full-stack Next.js hingga siap production Docker `standalone`, SEO teknis lengkap, i18n, dan asisten AI streaming.

---

## 3. Role pengguna dan aturan bisnis (Business Rules)

- **Role (`GUEST`, `CUSTOMER`, `EDITOR`, `MERCHANT_ADMIN`):** pengunjung publik dapat membaca katalog & artikel serta mengelola keranjang sementara; checkout akhir, riwayat pesanan, dan dashboard editor wajib terautentikasi.
- **Aturan bisnis inti:**
  - `BR-01` **Harga & stok tepercaya di server:** Server Action checkout menghitung ulang subtotal, ongkos kirim, diskon, dan pajak dari data server — **tidak pernah** mempercayai total harga dari form client.
  - `BR-02` **Uang integer IDR & pembulatan eksplisit:** seluruh harga dan diskon diproses sebagai integer rupiah tanpa floating-point.
  - `BR-03` **Idempotency checkout & QRIS sandbox:** pembuatan transaksi QRIS menyertakan idempotency key per checkout agar klik ulang atau retry jaringan tidak membuat dua tagihan.
  - `BR-04` **Proteksi kebocoran data server:** komponen Server hanya mengirim DTO publik yang aman (tidak mengirim harga modal supplier atau NIK/alamat pengguna lain ke payload RSC).
  - `BR-05` **SEO & canonical URL konsisten:** parameter filter non-kanonis (mis. `utm_*`, urutan sementara) tidak menduplikasi URL kanonis mesin pencari.

---

## 4. Acceptance criteria bertahap (M1–M5)

### M1 · Katalog SSR, URL filter & Server Action keranjang (setelah Bagian I)
- [x] Halaman katalog (`/products`) dan editorial (`/articles/[slug]`) di-render di Server Component dengan filter kategori & pencarian di `searchParams` dan fallback `loading.tsx` / `<Suspense>`.
- [x] Penambahan item ke keranjang memakai Server Action + `useActionState` tervalidasi Zod 4 di server tanpa menghilangkan progressive enhancement.
- [x] Pemisahan tegas modul sensitif dengan `"server-only"`.

### M2 · Cache Components, media & checkout QRIS real-time (setelah Bagian II)
- [x] Cache Components (`cacheComponents: true`, `"use cache"`, `cacheTag`) memisahkan shell produk ter-cache dari stok/keranjang dinamis.
- [x] Optimasi gambar katalog & hero memakai `next/image` (priority LCP, `sizes` akurat, zero CLS) serta `next/font`.
- [x] Status pembayaran QRIS sandbox diperbarui live melalui SSE Route Handler (`ReadableStream`) tanpa polling agresif.

### M3 · Proxy, BFF Auth, Playwright & Observability (setelah Bagian III)
- [x] `proxy.ts` mengelola redirect optimistik sesi dan header keamanan CSP cryptographic nonce; setiap DAL & Server Action wajib memvalidasi sesi ulang.
- [x] Test suite lengkap: Vitest untuk logika DAL/Action murni, Testing Library + MSW 3 untuk pulau Client, serta Playwright E2E melawan `next build && next start`.
- [x] `error.tsx`/`global-error.tsx` berfungsi baik dan `instrumentation.ts` mengirim OpenTelemetry trace lintas server ke endpoint API.

### M4 · Modular DAL, Turborepo & Standalone Ops (setelah Bagian IV–V)
- [x] Struktur kode memisahkan `app/` tipis dari `features/`, `entities/`, dan `server/dal/` di dalam Turborepo (`@nusamarket/ui`, `@nusamarket/contracts`).
- [x] Multi-stage Dockerfile menghasilkan image `output: "standalone"` non-root dengan konfigurasi environment runtime server terpisah dari build-time.
- [x] Offline app-shell dasar via Serwist PWA serta audit header `Cache-Control` lulus di Playwright.

### M5 · Technical SEO, DB BFF & Asisten Belanja AI (setelah Bagian VI)
- [x] Routing multilingual `next-intl` (`[locale]` ID/EN) lengkap dengan JSON-LD Schema.org, `sitemap.ts`, `robots.ts`, dan `opengraph-image.tsx`.
- [x] Integrasi database PostgreSQL (`infra/` profile `nextjs`) + transaksi checkout idempotent di Route Handler / Action BFF.
- [x] Asisten belanja AI streaming dengan Server Tool pencarian katalog produk & sanitasi Markdown aman XSS.
