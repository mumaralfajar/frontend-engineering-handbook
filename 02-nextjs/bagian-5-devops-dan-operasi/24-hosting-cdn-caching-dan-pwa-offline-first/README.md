# Modul 24: Hosting, CDN Caching & PWA Offline-First

**Track:** Next.js · **Bagian V:** DevOps & Operasi · **Level:** Lanjut · **Estimasi waktu:** 5 jam

> **Ringkasan singkat:** Merancang strategi *hosting* Next.js (Vercel vs Node.js `standalone` di balik *reverse proxy*), penyetelan header [Cache-Control](../../05-lampiran/glosarium.md#cache-control) untuk CDN, serta arsitektur [PWA](../../05-lampiran/glosarium.md#pwa) *offline-first* berbasis [Service Worker](../../05-lampiran/glosarium.md#service-worker) (pola Serwist) yang aman terhadap data terautentikasi.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda diharapkan mampu:

1. Membandingkan topologi *hosting* Next.js (Vercel *managed platform* vs kontainer Node.js `standalone` + Nginx/Cloudflare CDN) beserta konsekuensi *caching* dan *streaming*-nya.
2. Mengonfigurasi header [Cache-Control](../../05-lampiran/glosarium.md#cache-control) (`public, s-maxage, stale-while-revalidate` untuk katalog publik dan `private, no-store` untuk data pengguna/sesi).
3. Menerapkan [PWA](../../05-lampiran/glosarium.md#pwa) *offline-first* di App Router (`src/app/manifest.ts`, halaman cadangan `/offline`, serta [Service Worker](../../05-lampiran/glosarium.md#service-worker) berpola Serwist) yang mengecualikan rute autentikasi dan *checkout*.
4. Mengaudit header *cache* dan perilaku *offline fallback* secara otomatis.

---

## Topologi Hosting & Strategi CDN `Cache-Control`

Pilihan *hosting* Next.js bermuara pada dua pola utama:
- **Platform Terkelola (misalnya Vercel):** *Edge Network* otomatis memahami *ISR*, `revalidateTag`, dan *header* `Cache-Control` Next.js tanpa konfigurasi *reverse proxy* tambahan.
- **Self-Hosted (`output: "standalone"` + CDN):** Anda menempatkan Cloudflare, CloudFront, atau Nginx di depan klaster kontainer Node.js. Pada topologi ini, tim wajib mendefinisikan *header* `Cache-Control` secara eksplisit pada *Route Handler* maupun `headers()` di `next.config.ts`.

| Jenis Rute / Aset | Header `Cache-Control` | Alasan Teknis |
| :--- | :--- | :--- |
| `/_next/static/*` | `public, max-age=31536000, immutable` | Nama berkas berisi *content hash*; aman di-*cache* selamanya. |
| `/api/v1/public-catalog` | `public, s-maxage=60, stale-while-revalidate=300` | Disimpan di CDN bersama selama 60 detik dan tetap responsif saat revalidasi latar. |
| `/api/auth/*`, `/checkout`, `/api/private/*` | `private, no-store` | Mengandung sesi/identitas pengguna; dilarang keras tersimpan di CDN bersama maupun *Service Worker*. |

> [!IMPORTANT]
> **Di production:** Jangan pernah mengembalikan `public, s-maxage=...` pada respons yang membaca `cookies()` atau `Authorization` header. Jika terlanjur di-*cache* CDN, pengguna A dapat menerima halaman atau keranjang belanja milik pengguna B (*cache poisoning / PII leak*).

---

## PWA Offline-First yang Aman Autentikasi (Pola Serwist)

Penerapan [PWA](../../05-lampiran/glosarium.md#pwa) pada aplikasi *e-commerce* seperti NusaMarket membutuhkan batas tegas antara aset publik yang boleh di-*cache* dan rute sensitif yang wajib selalu *network-only*:

```mermaid
flowchart LR
    A["Request di Browser"] --> B{"Service Worker<br/>(sw.js)"}
    B -->|"/api/auth, /checkout,<br/>/api/private"| C["Network-Only<br/>(Bypass Cache SW)"]
    B -->|"/_next/static/*,<br/>ikon, font"| D["Cache-First"]
    B -->|"Navigasi Halaman<br/>(HTML)"| E["Network-First<br/>(Fallback -> /offline)"]
```

Komponen inti di App Router:
1. **`src/app/manifest.ts`:** Menghasilkan `manifest.webmanifest` terketik rapi via API bawaan Next.js (`MetadataRoute.Manifest`).
2. **`src/app/offline/page.tsx`:** Halaman cadangan ringan tanpa ketergantungan *network* agar pengguna tetap mendapat umpan balik informatif saat kehilangan koneksi.
3. **Kebijakan rute Service Worker (`public/sw.js` & Serwist runtime caching):** Menerapkan *bypass* penuh untuk `/api/auth`, `/checkout`, dan permintaan non-`GET`, serta memakai `/offline` hanya untuk navigasi dokumen yang gagal terhubung ke jaringan.

> [!WARNING]
> **Jebakan:** Jika Anda mengaktifkan `CacheFirst` atau menyimpan seluruh respons HTML tanpa mengecualikan `/checkout` atau `/api/auth`, *Service Worker* dapat menyajikan status sesi usang setelah pengguna melakukan *logout* (*stale auth state*). Selalu tulis daftar pengecualian (*bypass*) sebagai aturan paling atas di *Service Worker*.

---

## Jembatan Legacy

Pada era Pages Router, banyak proyek memakai paket `next-pwa` generasi lama yang tidak lagi aktif dirawat dan kerap bermasalah dengan konfigurasi *Webpack/Turbopack* modern serta App Router RSC payload (`?_rsc=`). Migrasi ke pola **Serwist** (penerus modern berbasis Workbox) bersama `src/app/manifest.ts` bawaan Next.js membuat *precaching*, *runtime caching*, dan pengecualian rute autentikasi jauh lebih terkontrol dan aman terhadap *React Server Components*.

---

## Latihan

Seluruh latihan berada di folder [`kode/`](kode/README.md) dan kunci jawabannya di [`solusi/`](solusi/).

1. **Latihan 1 — Kebijakan Header `Cache-Control` CDN (`solusi/latihan-1/`):**
   Buat fungsi `resolveCdnCacheControl(pathname)` yang mengembalikan header *cache* tepat untuk aset statis, katalog publik, dan rute privat/autentikasi.
2. **Latihan 2 — Klasifikasi Strategi Service Worker (`solusi/latihan-2/`):**
   Implementasikan `resolveSwStrategy(pathname, method)` yang memastikan rute `/api/auth/*`, `/checkout`, dan method selain `GET` selalu memakai strategi `network-only`.
3. **Latihan 3 — Validator Web App Manifest (`solusi/latihan-3/`):**
   Tulis utilitas pemvalidasi objek `manifest.ts` yang memeriksa `name`, `start_url`, `display: "standalone"`, dan minimal satu ikon berukuran `192x192` atau `512x512`.
4. **Latihan 4 — Audit Header Keamanan & Cache Respons (`solusi/latihan-4/`):**
   Buat fungsi audit yang menolak kombinasi berbahaya antara rute ber-`set-cookie` dan header `Cache-Control: public`.

---

## Checkpoint capstone

- [ ] *Offline app-shell* dasar via Serwist PWA serta audit *header* `Cache-Control` lulus di Playwright pada [Capstone NusaMarket Milestone M4](../../capstone-nusamarket/README.md).

---

**Navigasi:** [← Modul 23: CI/CD, Supply Chain Security & Feature Flags](../23-cicd-supply-chain-security-dan-feature-flags/README.md) · [Bagian V: DevOps & Operasi →](../README.md)
