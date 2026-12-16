# Modul 30 · Migrasi Pages Router → App Router & Multi-Zone Scaling

**Track:** Next.js (TypeScript 7 · App Router) · **Bagian VI:** Integrasi & Topik Khusus  
**Level:** Lanjut  
**Estimasi:** ±4 jam  
**Prasyarat:** Memahami seluruh fondasi App Router, [Next.js Multi-Zones](../../../05-lampiran/glosarium.md#nextjs-multi-zones), dan [Cache-Control](../../../05-lampiran/glosarium.md#cache-control).

> **Ringkasan singkat:** Checklist migrasi bertahap dari Pages Router (`pages/`) ke App Router (`app/`) secara berdampingan, pemetaan `getServerSideProps`/`getStaticProps` serta `_app`/`_document` ke `layout.tsx` dan [Server Component](../../../05-lampiran/glosarium.md#server-component), serta penskalaan organisasi besar dengan [Next.js Multi-Zones](../../../05-lampiran/glosarium.md#nextjs-multi-zones) dan pemantauan CDN cache hit ratio.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menjalankan migrasi bertahap (incremental adoption) antara direktori `pages/` dan `app/` dalam satu repositori tanpa memutus trafik produksi.
2. Memetakan `getServerSideProps`, `getStaticProps`, `getStaticPaths`, serta `_app.tsx` / `_document.tsx` ke padanan modern di App Router (`page.tsx`, `generateStaticParams`, `layout.tsx`).
3. Mengukur dan mengoptimalkan CDN cache hit ratio lintas zona pada arsitektur [Next.js Multi-Zones](../../../05-lampiran/glosarium.md#nextjs-multi-zones).
4. Menjaga kesamaan header, footer, dan cookie sesi saat `pages/` dan `app/` hidup berdampingan selama masa transisi.

---

## Konsep

### 1. Migrasi Bertahap Pages Router → App Router

Next.js mengizinkan folder `pages/` dan `app/` hidup berdampingan dengan syarat tidak ada dua berkas yang menyelesaikan URL rute yang sama persis.

| Pola Pages Router Lama | Padanan App Router Modern |
| :--- | :--- |
| `pages/_document.tsx` & `_app.tsx` | `app/layout.tsx` (`<html>`, `<body>`, Provider global) |
| `getServerSideProps` | Async Server Component dengan data dinamis (`cookies()`, `connection()`) |
| `getStaticProps` + `getStaticPaths` | Async Server Component + `generateStaticParams` + `"use cache"` |
| `next/router` (`useRouter`) | `next/navigation` (`useRouter`, `usePathname`, `useSearchParams`) |

```mermaid
flowchart LR
    A["Trafik Masuk nusamarket.test"] --> B{"Router Check"}
    B -->|"Rute Lama: /legacy/*"| C["pages/ (Pages Router)"]
    B -->|"Rute Baru: /products/*"| D["app/ (App Router)"]
    C -.->|"Cookie Sesi Domain=.nusamarket.test"| D
```

### 2. Multi-Zone Scaling & Pemantauan Cache Hit Ratio

Ketika satu aplikasi sudah terlalu besar untuk satu tim, pecah domain menjadi zona independen menggunakan pola [Strangler Fig](../../../05-lampiran/glosarium.md#strangler-fig) dan [Next.js Multi-Zones](../../../05-lampiran/glosarium.md#nextjs-multi-zones), lalu pantau **CDN Cache Hit Ratio** (`hits / (hits + misses)`) untuk memastikan static shell dan aset `assetPrefix` tidak membanjiri origin server.

### Legacy Bridge Note

Saat `pages/` dan `app/` hidup bersama, navigasi antar-rute `pages/` dan `app/` memicu full page reload (hard navigation). Pastikan komponen header/footer bersama serta cookie sesi memakai domain cookie yang sama (`.nusamarket.test`, `HttpOnly`, `SameSite=Lax`) agar pengguna tidak merasa terputus atau ter-logout saat berpindah halaman.

---

## Praktik

Kode lab lengkap tersedia di [`kode/`](kode/README.md):

- [`kode/src/lib/migration-planner.ts`](kode/src/lib/migration-planner.ts) — `auditPagesToAppRoute`, `mapLegacyDataFetcher`, `computeCdnCacheHitRatio`, dan `resolveMultiZoneTarget`.
- [`kode/test/pages-to-app-migration.test.ts`](kode/test/pages-to-app-migration.test.ts) — pengujian unit lengkap skenario migrasi dan kalkulasi cache hit ratio.

```powershell
cd 02-nextjs/bagian-6-integrasi-dan-topik-khusus/30-migrasi-pages-router-ke-app-router-dan-multi-zone-scaling/kode
.\uji.ps1
```

Hasil yang diharapkan: `next build`, `tsc --noEmit`, `vitest run` (3/3 test), dan `solusi/latihan-1..4` seluruhnya lulus (`7/7`).

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Migrasikan rute dari daun yang paling terisolasi (misalnya halaman artikel atau detail produk publik) terlebih dahulu, pantau error rate dan cache hit ratio CDN selama 24 jam, baru lanjutkan ke rute transaksi kritis.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Mengaktifkan rute yang sama di `pages/products.tsx` dan `app/products/page.tsx` sekaligus akan menyebabkan build error konflik rute di Next.js. Selalu hapus atau pindahkan berkas `pages/` segera setelah padanan `app/` siap.

---

## Latihan

Seluruh latihan berada di folder [`kode/`](kode/README.md) dan kunci jawabannya di [`solusi/`](solusi/).

1. **Latihan 1 — Audit Konflik & Kesiapan Migrasi Rute (`solusi/latihan-1/`):**
   Implementasikan `auditPagesToAppRoute(pagesRoutes, appRoutes)` untuk mendeteksi tabrakan path antara `pages/` dan `app/`.
2. **Latihan 2 — Pemeta Data Fetcher Lama (`solusi/latihan-2/`):**
   Buat `mapLegacyDataFetcher(fetcherName)` untuk menerjemahkan `getServerSideProps`, `getStaticProps`, dan `getStaticPaths` ke pola App Router.
3. **Latihan 3 — Kalkulator CDN Cache Hit Ratio (`solusi/latihan-3/`):**
   Tulis `computeCdnCacheHitRatio(hits, misses)` yang mengembalikan persentase cache hit yang aman dari pembagian nol.
4. **Latihan 4 — Pembangun Header Cookie Sesi Lintas Zona (`solusi/latihan-4/`):**
   Implementasikan `buildSharedSessionCookieHeader(token, domain)` agar sesi tetap sinkron di `pages/` dan `app/`.

---

## Di dunia nyata

Perusahaan dengan ratusan halaman legacy Pages Router memigrasikan rute satu per satu ke App Router selama beberapa kuartal tanpa mengganggu konversi checkout harian.

---

## Ringkasan

- Migrasi `pages/` → `app/` berjalan mulus secara bertahap selama tidak ada konflik URL dan sesi cookie berbagi domain yang sama.
- Pemantauan cache hit ratio CDN memastikan penskalaan Multi-Zones tetap hemat biaya origin.

---

## Referensi resmi

- [Next.js Docs: Migrating from Pages to App Router](https://nextjs.org/docs/app/guides/migrating/app-router-migration)
- [Next.js Docs: Multi-Zones](https://nextjs.org/docs/app/guides/multi-zones)

---

## Checkpoint capstone

- [x] Kesiapan migrasi bertahap, pemisahan domain antar-zona, dan integrasi akhir seluruh milestone M1–M5 tervalidasi pada [Capstone NusaMarket Milestone M5](../../capstone-nusamarket/README.md).

---

**Navigasi:** [← Modul 29: Technical SEO, OpenGraph Dinamis, Sitemap & Proxy Lanjutan](../29-technical-seo-opengraph-dinamis-sitemap-dan-proxy-lanjutan/README.md) · [Bagian VI: Integrasi & Topik Khusus](../README.md) · [Silabus](../../../SILABUS.md)
