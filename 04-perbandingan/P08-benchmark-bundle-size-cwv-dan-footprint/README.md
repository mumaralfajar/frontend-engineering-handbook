# P08 · Benchmark Bundle Size, Core Web Vitals & Memory Footprint

**Bagian:** 04 · Perbandingan Lintas Framework  
**Level:** Menengah–Lanjut  
**Estimasi:** ±4 jam  
**Prasyarat:** Memahami metrik performa rendering dan bundle budget dari Modul 12 dan 19.

> **Ringkasan singkat:** Cara merancang dan membaca benchmark frontend secara jujur (First Load JS, TTFB, [LCP](../../05-lampiran/glosarium.md#lcp), [INP](../../05-lampiran/glosarium.md#inp), [CLS](../../05-lampiran/glosarium.md#cls), serta memori runtime), menyandingkan profil ketiga aplikasi capstone dengan [Bundle budget](../../05-lampiran/glosarium.md#bundle-budget) ketat, serta membedakan biaya baseline framework dari kesalahan kode aplikasi sendiri.

---

## Tujuan pembelajaran

Setelah mempelajari modul ini, Anda mampu:

1. Merancang skenario pengukuran performa yang adil (production build, kompresi Brotli/Gzip, cold load vs navigasi SPA, dan tabel padat).
2. Membandingkan dampak arsitektur terhadap [LCP](../../05-lampiran/glosarium.md#lcp), [INP](../../05-lampiran/glosarium.md#inp), dan [CLS](../../05-lampiran/glosarium.md#cls) di React SPA, Next.js App Router, dan Angular 22 Zoneless.
3. Mengidentifikasi apakah bottleneck performa berasal dari baseline framework atau dari kesalahan implementasi aplikasi (seperti barrel file raksasa atau render tanpa virtualization).

---

## Analisis & perbandingan

```mermaid
flowchart LR
    A["Audit Performa Jujur"] --> B["Cold Load: TTFB, Initial JS (Gzip/Brotli), LCP"]
    A --> C["Interaksi: INP Tabel Padat & Form Validasi"]
    A --> D["Stabilitas & Memori: CLS <= 0.1 & Heap Snapshot Setelah Navigasi"]
```

| Metrik & Karakteristik | React 19 + Vite 8 (AntreRapi) | Next.js 16 (NusaMarket) | Angular 22 Zoneless (FinCore) |
|---|---|---|---|
| **Baseline Initial JS** | Sangat kecil pada shell awal; bertambah sesuai library pilihan. | Nol JS untuk Server Component; hanya Client Islands yang dikirim. | ~82 kB transfer (303 kB raw pada build M5 FinCore dengan Material/CDK/SW). |
| **Kekuatan utama LCP** | Cepat bila aset di-cache CDN; bergantung API client untuk data awal. | Unggul untuk halaman publik karena HTML langsung dikirim dari server/cache. | Cepat di portal internal setelah Service Worker prefetch aktif; mendukung Hybrid SSR. |
| **Risiko memori runtime** | Listener/WebSocket tanpa cleanup di `useEffect`. | Cache RSC berlebih atau Client store tidak di-reset. | Observable RxJS tanpa `takeUntilDestroyed()` atau `refCount: true`. |
| **Penegakan CI** | Custom budget script di `uji.ps1` / Vite build check. | Analisis output `.next` + Playwright trace CWV. | `budgets` bawaan `angular.json` (`350kB` warn / `500kB` error). |

> [!IMPORTANT]
> **Di production:** Selalu ukur ukuran bundel memakai **estimated transfer size (Gzip/Brotli)** dari production build (`ng build`, `vite build`, `next build`), bukan dari raw dev bundle yang masih memuat source map dan HMR client.

> [!WARNING]
> **Jebakan:** Menyalahkan framework atas [LCP](../../05-lampiran/glosarium.md#lcp) lambat padahal penyebab sebenarnya adalah impor ikon seluruh paket tanpa tree-shaking, gambar hero tanpa dimensi (`CLS`), atau waterfall API 4 tingkat.

---

## Di dunia nyata

Dalam evaluasi performa ketiga capstone handbook ini:
- **FinCore Portal (Angular 22 M5):** Initial total tercatat `303.82 kB` raw (`82.99 kB` estimated transfer) dengan route fitur berat seperti `transfer-component` dan `approval-grid-component` dipecah menjadi lazy chunk terpisah sehingga tetap nyaman di bawah budget `350 kB`.
- **NusaMarket (Next.js 16):** Halaman katalog editorial meraih LCP lebih cepat pada koneksi seluler 4G karena HTML sudah jadi sebelum JavaScript selesai dieksekusi.

---

## Latihan refleksi

1. Mengapa membandingkan ukuran bundel "Hello World" tidak cukup untuk memilih framework aplikasi enterprise?
2. Jika sebuah halaman Next.js memiliki skor [LCP](../../05-lampiran/glosarium.md#lcp) cepat tetapi [INP](../../05-lampiran/glosarium.md#inp) lambat (450 ms) saat klik filter, apa kemungkinan penyebab utamanya?
3. Bagaimana cara membuktikan ada tidaknya memory leak di aplikasi Angular atau React menggunakan Chrome DevTools Heap Snapshot?

---

## Bacaan lanjutan

- [web.dev: Core Web Vitals](https://web.dev/articles/vitals)
- [Angular Docs: Bundle Budgets](https://angular.dev/tools/cli/build#configuring-size-budgets)
- [Next.js Docs: Analytics & Speed Insights](https://nextjs.org/docs/app/guides/analytics)

---

**Navigasi:** [← P07 · Testing, DX & Build Toolchain](../P07-testing-dx-dan-build-toolchain/README.md) · [Perbandingan](../README.md) · [Silabus](../../SILABUS.md) · [P09 · Scorecard & ADR: Kapan Memilih yang Mana →](../P09-scorecard-dan-adr-kapan-memilih-yang-mana/README.md)
