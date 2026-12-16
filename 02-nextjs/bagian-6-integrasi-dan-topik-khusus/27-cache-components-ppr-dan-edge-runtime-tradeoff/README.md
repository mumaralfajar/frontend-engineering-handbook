# Modul 27 · Cache Components, PPR & Edge vs Node Runtime

**Track:** Next.js (TypeScript 7 · App Router) · **Bagian VI:** Integrasi & Topik Khusus  
**Level:** Lanjut  
**Estimasi:** ±5 jam  
**Prasyarat:** Memahami Server Components, `<Suspense>`, dan strategi caching pada Bagian II.

> **Ringkasan singkat:** Mendalami [Cache Components](../../../05-lampiran/glosarium.md#cache-components) Next.js 16 (`"use cache"`, `cacheLife`, `cacheTag`, `updateTag`) pada halaman hibrid, arsitektur [Partial Prerendering (PPR)](../../../05-lampiran/glosarium.md#ppr) yang memadukan static shell CDN dengan dynamic `<Suspense>` hole personalisasi, serta tradeoff Node.js runtime vs Edge runtime.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengaktifkan `cacheComponents: true` di `next.config.ts` dan memakai direktif `"use cache"`, `cacheLife()`, serta `cacheTag()` untuk komponen dan fungsi server.
2. Menyusun halaman [Partial Prerendering (PPR)](../../../05-lampiran/glosarium.md#ppr) dengan static shell yang langsung disajikan CDN sementara bagian dinamis terpersonalisasi dialirkan via `<Suspense>`.
3. Memilih secara tepat antara **Node.js runtime** dan **Edge runtime** berdasarkan kebutuhan library Node (`fs`, `crypto`), latensi cold start, serta koneksi TCP ke PostgreSQL/Redis.
4. Memigrasi konfigurasi cache segment lama (`export const dynamic`, `export const revalidate`) ke model [Cache Components](../../../05-lampiran/glosarium.md#cache-components).

---

## Konsep

### 1. Cache Components & Partial Prerendering (PPR)

Saat `cacheComponents: true` diaktifkan, Next.js 16 memaksa seluruh akses dinamis (`cookies()`, `headers()`, `connection()`, `searchParams`) berada di dalam batas `<Suspense>`. Hasilnya:
- **Static Shell (CDN):** Header, navigasi, dan katalog berlabel `"use cache"` di-prerender saat build menjadi shell statis super cepat.
- **Dynamic Hole (`<Suspense>`):** Bagian personalisasi seperti rekomendasi keranjang pengguna di-stream paralel setelah shell tiba di browser.

```mermaid
flowchart LR
    A["Request /"] --> B["Static Shell: Cache Components"]
    B --> C["Kirim HTML Shell Instan"]
    B --> D["Suspense Hole: connection()"]
    D --> E["Stream Personalisasi Pengguna"]
```

### 2. Node.js Runtime vs Edge Runtime

| Kriteria | Node.js Runtime | Edge Runtime |
| :--- | :--- | :--- |
| API & Library | Penuh (`node:fs`, `node:crypto`, SDK DB TCP) | Web Standard API saja (tanpa koneksi TCP mentah) |
| Koneksi Database | Connection pool PostgreSQL/Redis langsung | Harus via HTTP/WebSocket driver atau proxy |
| Kasus Ideal | Checkout BFF, SSR berat, ORM PostgreSQL | Redirect ringan, A/B header, autentikasi JWT |

### Legacy Bridge Note

Pada Next.js 13–15 awal, pengembang mengontrol caching per rute dengan `export const dynamic = 'force-dynamic'` atau `export const revalidate = 60`. Di Next.js 16 dengan `cacheComponents: true`, pengaturan berbasis segment tersebut digantikan oleh `"use cache"` + `cacheLife()` pada tingkat komponen atau fungsi agar komposisi caching lebih granular.

---

## Praktik

Kode lab lengkap tersedia di [`kode/`](kode/README.md):

- [`kode/next.config.ts`](kode/next.config.ts) — mengaktifkan `cacheComponents: true`.
- [`kode/src/server/catalog-cache.ts`](kode/src/server/catalog-cache.ts) — fungsi server `"use cache"` dengan `cacheLife('minutes')` dan `cacheTag('nusamarket-catalog')`.
- [`kode/src/app/page.tsx`](kode/src/app/page.tsx) — menggabungkan static shell ter-cache dan `<Suspense>` hole dinamis via `connection()`.
- [`kode/src/lib/runtime-selector.ts`](kode/src/lib/runtime-selector.ts) — penentu runtime Node.js vs Edge.

```powershell
cd 02-nextjs/bagian-6-integrasi-dan-topik-khusus/27-cache-components-ppr-dan-edge-runtime-tradeoff/kode
.\uji.ps1
```

Hasil yang diharapkan: `next build`, `tsc --noEmit`, `vitest run` (3/3 test), dan `solusi/latihan-1..4` seluruhnya lulus (`7/7`).

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Pertahankan **Node.js runtime** sebagai default untuk rute yang berinteraksi dengan database relasional atau SDK server kompleks; gunakan Edge runtime secara selektif hanya ketika latensi geografis di layer gateway benar-benar terukur keuntungannya.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Mengakses `cookies()` atau `connection()` langsung di `page.tsx` teratas tanpa membungkus komponen pemanggilnya dalam `<Suspense>` akan menggagalkan `next build` saat `cacheComponents: true` aktif, karena seluruh static shell PPR terblokir.

---

## Latihan

Seluruh latihan berada di folder [`kode/`](kode/README.md) dan kunci jawabannya di [`solusi/`](solusi/).

1. **Latihan 1 — Selektor Runtime Node.js vs Edge (`solusi/latihan-1/`):**
   Implementasikan `chooseNextRuntime(requirements)` yang memilih `'nodejs'` jika membutuhkan TCP database/Node API dan `'edge'` untuk logika stateless ringan.
2. **Latihan 2 — Klasifikasi Slot PPR (`solusi/latihan-2/`):**
   Buat `classifyPprSlot(usesCookies, usesUseCache)` untuk menentukan apakah sebuah blok masuk `static-shell` atau `dynamic-suspense`.
3. **Latihan 3 — Perencana Cache Tag & Life (`solusi/latihan-3/`):**
   Tulis `buildCacheTagPlan(domain)` yang memetakan domain katalog/promo ke `cacheLife` dan `cacheTag` standar.
4. **Latihan 4 — Migrasi Segment Config Lama (`solusi/latihan-4/`):**
   Implementasikan `mapLegacySegmentConfig(legacy)` yang mengonversi `dynamic` / `revalidate` lama menjadi rekomendasi Cache Components Next.js 16.

---

## Di dunia nyata

Halaman storefront bertrafik tinggi menggabungkan shell katalog yang di-cache berjam-jam dengan slot keranjang dan stok personalisasi di dalam `<Suspense>` agar TTFB tetap di bawah 50 ms dari edge CDN.

---

## Ringkasan

- `cacheComponents: true` dan `"use cache"` memisahkan shell statis dari hole `<Suspense>` dinamis di PPR.
- Node.js runtime tetap menjadi pilihan utama untuk integrasi database TCP dan ekosistem library Node lengkap.

---

## Referensi resmi

- [Next.js Docs: `use cache` & Cache Components](https://nextjs.org/docs/app/api-reference/directives/use-cache)
- [Next.js Docs: Edge and Node.js Runtimes](https://nextjs.org/docs/app/building-your-application/rendering/edge-and-nodejs-runtimes)

---

## Checkpoint capstone

- [x] Strategi Cache Components (`"use cache"`, `cacheTag`), PPR `<Suspense>`, dan pemilihan runtime Node.js untuk DAL database konsisten pada [Capstone NusaMarket Milestone M5](../../capstone-nusamarket/README.md).

---

**Navigasi:** [← Modul 26: Integrasi AI/LLM di Frontend](../26-integrasi-ai-llm-di-frontend-streaming-rag-ui-dan-mcp/README.md) · [Modul 28: Next.js sebagai BFF Penuh dengan PostgreSQL & ORM →](../28-nextjs-sebagai-bff-penuh-postgresql-dan-orm/README.md) · [Silabus](../../../SILABUS.md)
