# P09 · Scorecard & ADR: Kapan Memilih React, Next.js, atau Angular

**Bagian:** 04 · Perbandingan Lintas Framework  
**Level:** Menengah–Lanjut  
**Estimasi:** ±3 jam  
**Prasyarat:** Telah meninjau perbandingan P01–P08.

> **Ringkasan singkat:** Matriks scorecard keputusan 20+ dimensi (SEO, interaktivitas, komposisi tim, regulasi, hosting, DX, dan pemeliharaan jangka panjang), skenario nyata pemilihan stack, serta template [ADR](../../05-lampiran/glosarium.md#adr) siap pakai untuk dipresentasikan kepada VP Engineering atau CTO.

---

## Tujuan pembelajaran

Setelah mempelajari modul ini, Anda mampu:

1. Mengevaluasi proyek baru secara objektif menggunakan matriks scorecard 20+ dimensi tanpa bias preferensi pribadi.
2. Menentukan skenario bisnis dan organisasi kapan React 19 + Vite 8, Next.js 16, atau Angular 22 menjadi pilihan paling hemat risiko.
3. Menyusun dokumen [ADR](../../05-lampiran/glosarium.md#adr) lengkap dengan konteks, opsi, trade-off, dan rencana mitigasi risiko.

---

## Analisis & perbandingan

```mermaid
flowchart LR
    A["Mulai Keputusan Stack"] --> B{"Butuh SEO Publik & SSR Instan?"}
    B -->|"Ya"| C["Pilih Next.js 16 App Router"]
    B -->|"Tidak (Aplikasi di Belakang Login)"| D{"Tim Multi-Squad Enterprise + Standar Ketat?"}
    D -->|"Ya"| E["Pilih Angular 22 (Signals/Zoneless)"]
    D -->|"Tidak / Startup Cepat / Talenta React"| F["Pilih React 19 + Vite 8"]
```

### Matriks Scorecard Keputusan (21 Dimensi)

| # | Dimensi Evaluasi | React 19 + Vite 8 | Next.js 16 App Router | Angular 22 (Zoneless) |
|---|---|---|---|---|
| 1 | SEO & Organic Traffic | Rendah (CSR) | **Sangat Tinggi** | Menengah (Hybrid SSR) |
| 2 | Kompleksitas Hosting | **Sangat Rendah (CDN Statis)** | Menengah–Tinggi (Node/Edge) | **Rendah (CDN/Nginx Statis)** |
| 3 | Kecepatan Onboarding Tim Kecil | **Tinggi** | Menengah | Menengah |
| 4 | Konsistensi Lintas 5+ Squad | Rendah (perlu aturan ketat) | Menengah | **Sangat Tinggi** |
| 5 | BFF & Server Actions Bawaan | Tidak ada (pakai backend terpisah) | **Sangat Tinggi** | Tidak ada (pakai BFF/Spring/Nest) |
| 6 | Standarisasi Forms Kompleks | Menengah (RHF + Zod) | Menengah | **Sangat Tinggi** |
| 7 | Ketersediaan Talenta Lokal | **Sangat Tinggi** | Tinggi | Sedang |
| 8 | Risiko Library Abandonment | Menengah–Tinggi | Rendah | **Sangat Rendah** |
| 9 | Kecepatan Dev Server & HMR | **Sangat Tinggi (Vite 8)** | Tinggi (Turbopack) | Tinggi (esbuild) |
| 10 | Pemisahan Server vs Client | Tidak relevan (CSR) | **Ketat (RSC + `server-only`)** | Opsional (Hybrid SSR) |
| 11 | Ukuran Initial JS Publik | Kecil–Sedang | **Sangat Kecil (RSC)** | Sedang |
| 12 | Ergonomi Realtime / Backpressure | Tinggi (Custom Hooks) | Menengah (Client Islands) | **Sangat Tinggi (RxJS + Signals)** |
| 13 | Dukungan Offline / PWA | Tinggi (Vite PWA) | Sedang (Serwist) | **Tinggi (`@angular/service-worker`)** |
| 14 | Kemudahan Upgrade 3–5 Tahun | Menengah (dependensi tersebar) | Menengah | **Tinggi (`ng update` schematics)** |
| 15 | Keamanan XSRF/CSP Bawaan | Manual / via BFF | Menengah (`proxy.ts` nonce) | **Tinggi (`CSP_NONCE`, XSRF)** |
| 16 | Aksesibilitas Komponen Bawaan | Via Radix/Aria library | Via Radix/Aria library | **Tinggi (Angular CDK A11y)** |
| 17 | Testing Piramida Terintegrasi | Tinggi (Vitest + MSW) | Menengah (perlu Playwright `next start`) | **Tinggi (Vitest + Harness + HttpMock)** |
| 18 | Generator Kode / Schematics | Manual / Plop | Manual | **Tinggi (Angular CLI Schematics)** |
| 19 | Cocok untuk Micro-Frontends | Menengah | Menengah (Multi-Zones) | **Tinggi (Native Federation)** |
| 20 | Kepatuhan Audit Regulasi Bank | Baik (butuh disiplin arsitek) | Baik (perlu hati-hati payload RSC) | **Sangat Tinggi** |
| 21 | Biaya Infrastruktur Server | **Minimal** | Butuh compute SSR aktif | **Minimal (mode SPA)** |

### Template ADR Siap Pakai

```markdown
# ADR-001: Pemilihan Framework Frontend untuk [Nama Produk]
- **Status:** Proposed | Accepted
- **Konteks:** [Kebutuhan SEO, autentikasi, ukuran tim, target regulasi, & hosting]
- **Opsi yang Dipertimbangkan:** React 19 + Vite 8, Next.js 16 App Router, Angular 22
- **Keputusan:** Memilih [Framework] karena [2-3 alasan utama yang terukur]
- **Konsekuensi & Mitigasi:** [Risiko utama dan langkah mitigasinya di CI/arsitektur]
```

> [!IMPORTANT]
> **Di production:** Keputusan framework yang baik selalu dimulai dari **kebutuhan produk dan profil organisasi**, bukan dari tren media sosial. Gunakan template ADR di atas untuk mendokumentasikan alasan keputusan agar tim di masa depan memahami konteks awalnya.

> [!WARNING]
> **Jebakan:** Mengubah framework di tengah proyek tanpa bukti bottleneck arsitektural nyata hampir selalu membuang waktu berbulan-bulan tanpa nilai bisnis baru bagi pengguna.

---

## Di dunia nyata

- **Startup SaaS B2B (AntreRapi):** Memilih React 19 + Vite 8 karena seluruh console berada di balik login, hosting cukup CDN statis, dan rekrutmen developer React di Indonesia paling cepat.
- **E-Commerce & Media (NusaMarket):** Wajib memakai Next.js 16 karena trafik organik Google (LCP & OpenGraph dinamis) adalah nyawa bisnis.
- **Core Banking & Enterprise (FinCore Portal):** Memilih Angular 22 karena standardisasi DI, Forms, keamanan bawaan, dan prediktabilitas upgrade 5 tahun ke depan bagi banyak squad.

---

## Latihan refleksi

1. Isi template ADR di atas untuk proyek nyata atau ide produk Anda sendiri dengan membandingkan minimal dua dari tiga framework.
2. Jika sebuah perusahaan e-commerce sudah memiliki backend Go yang sangat matang namun membutuhkan halaman produk super cepat untuk SEO, mengapa Next.js tetap relevan sebagai BFF tipis?
3. Kapan tim React + Vite lebih baik bermigrasi sebagian ke Next.js atau Astro hanya untuk halaman marketing publik alih-alih menulis ulang seluruh aplikasi?

---

## Bacaan lanjutan

- [ADR GitHub Organization: Architectural Decision Records](https://adr.github.io/)
- [Martin Fowler: Architecture Decision Records](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)

---

**Navigasi:** [← P08 · Benchmark Bundle Size, CWV & Footprint](../P08-benchmark-bundle-size-cwv-dan-footprint/README.md) · [Perbandingan](../README.md) · [Silabus](../../SILABUS.md)
