# Modul 12 · Performa Rendering & Pengalaman Pengguna

**Level:** Menengah  
**Estimasi:** ±5 jam  
**Prasyarat:** Memahami `<Suspense>`, Cache Components (`"use cache"`), dan desain pulau Client pada Modul 07–11.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menggabungkan [Streaming SSR](../../../05-lampiran/glosarium.md#streaming-ssr), [Partial Prerendering (PPR)](../../../05-lampiran/glosarium.md#ppr) via `cacheComponents: true`, dan optimasi gambar [LCP](../../../05-lampiran/glosarium.md#lcp) memakai `next/image` (`priority`, `sizes`, dimensi eksplisit nol [CLS](../../../05-lampiran/glosarium.md#cls)).
2. Mendeteksi direktif `"use client"` yang ditempatkan terlalu tinggi di pohon komponen agar ukuran Client JS bundle tetap ramping.
3. Memuat script pihak ketiga secara aman menggunakan `next/script` (`strategy="afterInteractive"` / `lazyOnload`) dan menjaga metrik [Core Web Vitals](../../../05-lampiran/glosarium.md#core-web-vitals) ([LCP](../../../05-lampiran/glosarium.md#lcp), [INP](../../../05-lampiran/glosarium.md#inp), [CLS](../../../05-lampiran/glosarium.md#cls)) tetap hijau.
4. Memigrasi tag `<img>` mentah serta pemuatan sinkron penuh pada Pages Router lama.

---

## 1. Partial Prerendering (PPR) & Cache Components

Dengan mengaktifkan `cacheComponents: true` di [`kode/next.config.ts`](kode/next.config.ts), Next.js 16 secara otomatis memadukan shell statis (`"use cache"`) dengan lubang dinamis (`<Suspense>`) dalam satu response HTTP yang sama.

```mermaid
flowchart TD
    Req["Request GET /"] --> Shell["Static Shell (use cache + HeroBanner next/image)"]
    Shell -->|"Dikirim instan (TTFB cepat)"| Browser["Browser"]
    Shell --> Hole["<Suspense fallback=Skeleton>"]
    Hole -->|"Stream paralel"| Dyn["DynamicFlashPrice (data real-time)"]
    Dyn -->|"HTML chunk menyusul"| Browser
```

Pengguna langsung melihat Hero Banner dan kerangka produk tanpa menunggu query stok/flash-sale yang dinamis, sehingga TTFB dan [LCP](../../../05-lampiran/glosarium.md#lcp) tetap cepat.

---

## 2. Optimasi Gambar LCP (`next/image`) & Zero CLS

Pada halaman e-commerce NusaMarket, gambar hero produk unggulan adalah kandidat **Largest Contentful Paint (LCP)** utama. Di [`kode/src/components/hero-banner.tsx`](kode/src/components/hero-banner.tsx):

- Gunakan komponen `<Image>` dari `next/image` dengan aset lokal terukur (`width={1200}` dan `height={630}`) agar browser langsung mencadangkan rasio ruang sebelum gambar selesai diunduh (nol [CLS](../../../05-lampiran/glosarium.md#cls)).
- Tambahkan prop `priority` pada satu gambar LCP above-the-fold agar Next.js menyisipkan `<link rel="preload">` dan tidak menundanya dengan `loading="lazy"`.
- Berikan `sizes="(max-width: 768px) 100vw, 1200px"` agar browser mengunduh varian ukuran yang presisi.

> [!WARNING]
> **Jebakan:** Jangan memasang `priority` pada seluruh daftar kartu produk! Jika 20 gambar memakai `priority`, browser memperebutkan bandwidth jaringan sehingga gambar hero LCP justru melambat. Gunakan `priority` hanya pada elemen LCP utama di viewport awal.

---

## 3. Menjaga Client Bundle Ramping & `next/script`

Setiap komponen yang ditandai `"use client"` akan menyeret seluruh subtree import-nya ke dalam JavaScript bundle browser — memengaruhi waktu hydration dan [INP](../../../05-lampiran/glosarium.md#inp).

- Pertahankan komponen tampilan murni seperti `HeroBanner` sebagai Server Component.
- Untuk skrip pihak ketiga (misalnya analitik kampanye NusaMarket), gunakan `next/script` dengan `strategy="afterInteractive"` atau `strategy="lazyOnload"` (lihat [`kode/src/components/analytics-script.tsx`](kode/src/components/analytics-script.tsx)) agar eksekusi skrip tidak memblokir parsing HTML utama.
- Gunakan evaluator ambang batas di [`kode/src/lib/web-vitals-budget.ts`](kode/src/lib/web-vitals-budget.ts) untuk memantau budget `LCP <= 2500ms`, `INP <= 200ms`, dan `CLS <= 0.1`.

> [!IMPORTANT]
> **Di production:** Jalankan `next build` secara berkala dengan `@next/bundle-analyzer` (`ANALYZE=true`) sebelum rilis besar untuk memastikan tidak ada library berat server-only (seperti parser atau SDK internal) yang tidak sengaja terseret masuk ke chunk Client.

---

## 4. Jembatan Legacy: `<img>` Mentah & Render Sinkron Pages Router

Pada Pages Router lama, tim sering menulis `<img src="/hero.jpg" />` tanpa `width`/`height` serta memblokir seluruh halaman dengan satu `getServerSideProps` monolitik sebelum HTML pertama dikirim.

Di App Router Next.js 16:

1. Ganti `<img>` mentah dengan `<Image width={...} height={...} sizes="..." />` agar otomatis mendapat konversi AVIF/WebP dan proteksi CLS.
2. Pecah bagian dinamis lambat ke dalam `<Suspense>` di bawah `cacheComponents: true` alih-alih menahan shell statis halaman.

---

## Latihan

1. **Latihan 1 — Validator `sizes` & `priority` Gambar LCP (`solusi/latihan-1`):** Buat fungsi validator properti gambar yang memastikan elemen hero LCP memiliki `priority: true`, `width`/`height` positif, dan `sizes` non-kosong.
2. **Latihan 2 — Gerbang Budget Core Web Vitals (`solusi/latihan-2`):** Implementasikan evaluator status `good` / `needs-improvement` / `poor` untuk metrik `LCP`, `INP`, dan `CLS` sesuai ambang batas Google Web Vitals.
3. **Latihan 3 — Perencana Shell Statis vs Lubang Dinamis PPR (`solusi/latihan-3`):** Buat helper yang mengelompokkan blok halaman e-commerce ke zona `"use cache"` (shell) atau `<Suspense>` (lubang dinamis).
4. **Latihan 4 — Auditor Legacy `<img>` & `<script>` Pemblokir (`solusi/latihan-4`):** Tulis fungsi audit statis yang mendeteksi `<img` tanpa dimensi maupun `<script` sinkron tanpa `strategy` non-blocking.

Jalankan seluruh verifikasi modul ini lewat PowerShell:

```powershell
.\kode\uji.ps1
```

---

## Checkpoint capstone

- [x] Optimasi gambar katalog & hero memakai `next/image` (`priority` LCP, `sizes` akurat, zero CLS) serta pemisahan shell ter-cache dan `<Suspense>` dinamis diterapkan pada [Capstone NusaMarket Milestone M2](../../capstone-nusamarket/README.md).

---

← [11 · Real-time UI: SSE, WebSocket & backpressure](../11-realtime-ui-sse-websocket-dan-backpressure/README.md) · [Bagian II](../README.md) · [Silabus](../../../SILABUS.md) · [13 · Autentikasi & manajemen sesi browser](../../bagian-3-production-ready/13-autentikasi-dan-manajemen-sesi-browser/README.md) →
