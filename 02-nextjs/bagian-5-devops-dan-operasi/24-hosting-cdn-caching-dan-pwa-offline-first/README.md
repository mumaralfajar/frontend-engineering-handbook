# Modul 24 · Hosting, CDN Caching & PWA Offline-First

**Track:** Next.js (TypeScript 7 · App Router) · **Bagian V:** DevOps & Operasi  
**Level:** Lanjut  
**Estimasi:** ±5 jam  
**Prasyarat:** Memahami containerization `standalone` (Modul 22) serta strategi caching Next.js.

> **Ringkasan singkat:** Merancang strategi hosting Next.js (Vercel vs Node.js `standalone` di balik reverse proxy), penyetelan header [Cache-Control](../../../05-lampiran/glosarium.md#cache-control) untuk CDN, serta arsitektur [PWA](../../../05-lampiran/glosarium.md#pwa) offline-first berbasis [Service Worker](../../../05-lampiran/glosarium.md#service-worker) (pola Serwist) yang aman terhadap data terautentikasi.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membandingkan topologi hosting Next.js (Vercel managed platform vs kontainer Node.js `standalone` + Nginx/Cloudflare CDN) beserta konsekuensi caching dan streaming-nya.
2. Mengonfigurasi header [Cache-Control](../../../05-lampiran/glosarium.md#cache-control) (`public, s-maxage, stale-while-revalidate` untuk katalog publik dan `private, no-store` untuk data pengguna/sesi).
3. Menerapkan [PWA](../../../05-lampiran/glosarium.md#pwa) offline-first di App Router (`src/app/manifest.ts`, halaman cadangan `/offline`, serta [Service Worker](../../../05-lampiran/glosarium.md#service-worker) berpola Serwist) yang mengecualikan rute autentikasi dan checkout.
4. Mengaudit header cache dan perilaku offline fallback secara otomatis.

---

## Konsep

### 1. Topologi Hosting & Strategi CDN `Cache-Control`

Pilihan hosting Next.js bermuara pada dua pola utama:
- **Platform Terkelola (misalnya Vercel):** Edge Network otomatis memahami ISR, `revalidateTag`, dan header `Cache-Control` Next.js tanpa konfigurasi reverse proxy tambahan.
- **Self-Hosted (`output: "standalone"` + CDN):** Anda menempatkan Cloudflare, CloudFront, atau Nginx di depan klaster kontainer Node.js. Pada topologi ini, tim wajib mendefinisikan header `Cache-Control` secara eksplisit pada Route Handler maupun `headers()` di `next.config.ts`.

| Jenis Rute / Aset | Header `Cache-Control` | Alasan Teknis |
| :--- | :--- | :--- |
| `/_next/static/*` | `public, max-age=31536000, immutable` | Nama berkas berisi content hash; aman di-cache selamanya. |
| `/api/v1/public-catalog` | `public, s-maxage=60, stale-while-revalidate=300` | Disimpan di CDN bersama selama 60 detik dan tetap responsif saat revalidasi latar. |
| `/api/auth/*`, `/checkout`, `/api/private/*` | `private, no-store` | Mengandung sesi/identitas pengguna; dilarang keras tersimpan di CDN bersama maupun Service Worker. |

### 2. PWA Offline-First yang Aman Autentikasi (Pola Serwist)

Penerapan [PWA](../../../05-lampiran/glosarium.md#pwa) pada aplikasi e-commerce seperti NusaMarket membutuhkan batas tegas antara aset publik yang boleh di-cache dan rute sensitif yang wajib selalu network-only (diimplementasikan di lab ini dengan `public/sw.js` zero-dependency yang mengikuti pola routing Serwist):

```mermaid
flowchart LR
    A["Request di Browser"] --> B{"Service Worker sw.js"}
    B -->|"/api/auth, /checkout, /api/private"| C["Network-Only Bypass Cache"]
    B -->|"/_next/static/*, ikon, font"| D["Cache-First"]
    B -->|"Navigasi Halaman HTML"| E["Network-First Fallback /offline"]
```

Komponen inti di App Router:
1. **`src/app/manifest.ts`:** Menghasilkan `manifest.webmanifest` terketik rapi via API bawaan Next.js (`MetadataRoute.Manifest`).
2. **`src/app/offline/page.tsx`:** Halaman cadangan ringan tanpa ketergantungan network agar pengguna tetap mendapat umpan balik informatif saat kehilangan koneksi.
3. **`src/components/service-worker-register.tsx` & `public/sw.js`:** Mendaftarkan Service Worker di mode produksi dan menerapkan bypass penuh untuk `/api/auth`, `/checkout`, dan permintaan non-`GET`, serta memakai `/offline` hanya untuk navigasi dokumen yang gagal terhubung ke jaringan.

### Legacy Bridge Note

Pada era Pages Router, banyak proyek memakai paket `next-pwa` generasi lama yang tidak lagi aktif dirawat dan kerap bermasalah dengan konfigurasi Webpack/Turbopack modern serta App Router RSC payload (`?_rsc=`). Migrasi ke pola **Serwist** (penerus modern berbasis Workbox) bersama `src/app/manifest.ts` bawaan Next.js membuat precaching, runtime caching, dan pengecualian rute autentikasi jauh lebih terkontrol dan aman terhadap React Server Components.

---

## Praktik

Kode lab lengkap tersedia di [`kode/`](kode/README.md):

- [`kode/next.config.ts`](kode/next.config.ts) — header `no-cache, no-store` untuk `/sw.js` dan `private, no-store` untuk `/checkout/:path*`.
- [`kode/src/lib/pwa-cache-policy.ts`](kode/src/lib/pwa-cache-policy.ts) — penentu strategi Service Worker dan `Cache-Control` CDN.
- [`kode/src/app/manifest.ts`](kode/src/app/manifest.ts), [`kode/src/app/offline/page.tsx`](kode/src/app/offline/page.tsx), dan [`kode/public/sw.js`](kode/public/sw.js).

```powershell
cd 02-nextjs/bagian-5-devops-dan-operasi/24-hosting-cdn-caching-dan-pwa-offline-first/kode
.\uji.ps1
```

Hasil yang diharapkan: `next build`, `tsc --noEmit`, `vitest run` (3/3 test), dan `solusi/latihan-1..4` seluruhnya lulus (7/7).

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah mengembalikan `public, s-maxage=...` pada respons yang membaca `cookies()` atau `Authorization` header. Jika terlanjur di-cache CDN, pengguna A dapat menerima halaman atau keranjang belanja milik pengguna B (cache poisoning / PII leak).

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Jika Anda mengaktifkan `CacheFirst` atau menyimpan seluruh respons HTML tanpa mengecualikan `/checkout` atau `/api/auth`, Service Worker dapat menyajikan status sesi usang setelah pengguna melakukan logout (stale auth state). Selalu tulis daftar pengecualian (bypass) sebagai aturan paling atas di Service Worker.

---

## Latihan

Seluruh latihan berada di folder [`kode/`](kode/README.md) dan kunci jawabannya di [`solusi/`](solusi/).

1. **Latihan 1 — Kebijakan Header `Cache-Control` CDN (`solusi/latihan-1/`):**
   Buat fungsi `resolveCdnCacheControl(pathname)` yang mengembalikan header cache tepat untuk aset statis, katalog publik, dan rute privat/autentikasi.
2. **Latihan 2 — Klasifikasi Strategi Service Worker (`solusi/latihan-2/`):**
   Implementasikan `resolveSwStrategy(pathname, method)` yang memastikan rute `/api/auth/*`, `/checkout`, dan method selain `GET` selalu memakai strategi `network-only`.
3. **Latihan 3 — Validator Web App Manifest (`solusi/latihan-3/`):**
   Tulis utilitas pemvalidasi objek `manifest.ts` yang memeriksa `name`, `start_url`, `display: "standalone"`, dan minimal satu ikon berukuran `192x192` atau `512x512`.
4. **Latihan 4 — Audit Header Keamanan & Cache Respons (`solusi/latihan-4/`):**
   Buat fungsi audit yang menolak kombinasi berbahaya antara rute ber-`set-cookie` dan header `Cache-Control: public`.

---

## Ringkasan

- Header `Cache-Control` CDN harus membedakan tegas antara aset immutable, katalog publik (`s-maxage` + `stale-while-revalidate`), dan rute privat (`private, no-store`).
- Service Worker PWA wajib mem-bypass `/api/auth`, `/checkout`, dan permintaan non-`GET` serta menyediakan fallback `/offline` yang ringan.

---

## Referensi resmi

- [Next.js Docs: Progressive Web Apps (PWA)](https://nextjs.org/docs/app/guides/progressive-web-apps)
- [Next.js Docs: `headers()` Config](https://nextjs.org/docs/app/api-reference/config/next-config-js/headers)

---

## Checkpoint capstone

- [x] Offline app-shell dasar via Serwist PWA serta audit header `Cache-Control` lulus di Playwright pada [Capstone NusaMarket Milestone M4](../../capstone-nusamarket/README.md).

---

**Navigasi:** [← Modul 23: CI/CD, Supply Chain Security & Feature Flags](../23-cicd-supply-chain-security-dan-feature-flags/README.md) · [Modul 25: Internationalization, Format Indonesia & Multi-Timezone →](../../bagian-6-integrasi-dan-topik-khusus/25-internationalization-format-indonesia-dan-multi-timezone/README.md) · [Silabus](../../../SILABUS.md)
