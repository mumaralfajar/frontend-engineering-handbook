# Frontend Engineering Handbook: React, Next.js & Angular

[![Handbook Integrity CI](https://github.com/mumaralfajar/frontend-engineering-handbook/actions/workflows/ci-handbook.yml/badge.svg)](https://github.com/mumaralfajar/frontend-engineering-handbook/actions/workflows/ci-handbook.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
![React 19](https://img.shields.io/badge/React-19.3-61DAFB?logo=react&logoColor=black)
![Next.js 16](https://img.shields.io/badge/Next.js-16.5-000000?logo=nextdotjs&logoColor=white)
![Angular 22](https://img.shields.io/badge/Angular-22-DD0031?logo=angular&logoColor=white)

Materi belajar mandiri frontend engineering dari nol sampai level production-ready dengan tiga arsitektur utama, ditulis dalam bahasa Indonesia. Setiap modul disertai project kode TypeScript yang dapat dijalankan dan diuji (`kode/`, `solusi/`, `uji.ps1`), penekanan pada konvensi tim, best practice production, serta Legacy Bridge untuk membaca codebase lama.

| Track | Stack & Fokus | Profil industri | Capstone |
|---|---|---|---|
| [01 · React](01-react/README.md) | React 19.3 + Vite 8 + TypeScript 7 (SPA) | Startup SaaS, dashboard operasional, UI interaktif kaya state | [SaaS Booking Console (AntreRapi)](01-react/capstone-saas-booking-console/README.md) |
| [02 · Next.js](02-nextjs/README.md) | Next.js 16.5 App Router + TypeScript 7 (Server-First) | Consumer e-commerce, media/editorial, SaaS publik SEO-critical & BFF | [Consumer E-Commerce & Editorial (NusaMarket)](02-nextjs/capstone-nusamarket/README.md) |
| [03 · Angular](03-angular/README.md) | Angular 22 + Signals/Zoneless + TypeScript 6 | Perbankan, finansial, BUMN, portal enterprise berregulasi ketat | [Enterprise Core Banking Portal (FinCore)](03-angular/capstone-fincore-portal/README.md) |

Pembagian industri di atas adalah kecenderungan pasar, bukan aturan. Penjelasan lengkapnya ada di [RENCANA-KURIKULUM.md](RENCANA-KURIKULUM.md) bagian 2.

> **Handbook pendamping (Backend):** untuk sisi server dan API yang berpasangan langsung dengan domain capstone di atas (termasuk NestJS `SaaS Booking Multi-tenant` dan Spring Boot `Mini Core Banking`), lihat [backend-engineering-handbook](https://github.com/mumaralfajar/backend-engineering-handbook).

---

## Struktur repository

```text
.
├── README.md                 # halaman ini
├── RENCANA-KURIKULUM.md      # rencana kurikulum yang disetujui: keputusan, stack, silabus, fase
├── PANDUAN-PENULISAN.md      # aturan bahasa, istilah, kode, callout, dan checklist penulis
├── SILABUS.md                # daftar lengkap 125 unit, estimasi jam, progres (dibuat otomatis)
├── SETUP.md                  # menyiapkan lingkungan kerja di Windows 11
├── 00-fondasi/               # 16 modul fondasi web, HTML/CSS modern, JS & TypeScript (F01–F16)
├── 01-react/                 # track React 19 + Vite 8: Bagian I–VI + capstone-saas-booking-console/
├── 02-nextjs/                # track Next.js 16 App Router: Bagian I–VI + capstone-nusamarket/
├── 03-angular/               # track Angular 22 Signals/Zoneless: Bagian I–VI + capstone-fincore-portal/
├── 04-perbandingan/          # 9 modul perbandingan & ADR lintas ketiga track (P01–P09)
├── 05-lampiran/              # glosarium, cheat sheet CLI, troubleshooting Windows, soal interview, referensi
├── infra/                    # docker-compose opsional mulai Bagian III (Keycloak, Postgres, Redis, OTel)
├── scripts/                  # generate-kerangka.mjs, silabus-data.mjs, cek-lingkungan.ps1
└── _template/                # template README modul dan README folder kode/solusi
```

| Folder / dokumen | Isi |
|---|---|
| [00-fondasi](00-fondasi/README.md) | Cara kerja browser & HTTP, HTML semantik & A11y, CSS modern, Git, JavaScript mendalam, TypeScript strict, Vite & pnpm, Vitest, REST/RFC 9457, keamanan web dasar, dan peta arsitektur rendering. Dipelajari **sekali saja** untuk ketiga track. |
| [01-react](01-react/README.md), [02-nextjs](02-nextjs/README.md), [03-angular](03-angular/README.md) | Tiga track mandiri sejak [00-fondasi](00-fondasi/README.md) dengan penomoran modul 1-to-1 (`01–26` paralel, `27–30` khusus track). |
| [04-perbandingan](04-perbandingan/README.md) | Rosetta Stone, model reaktivitas (Fiber vs RSC vs Signals), caching & data layer, keamanan/SSR, benchmark, serta ADR pemilihan framework. |
| [05-lampiran](05-lampiran/README.md) | [Glosarium](05-lampiran/glosarium.md), cheat sheet CLI, troubleshooting Windows, bank soal interview per track, dan referensi resmi. |
| [infra](infra/README.md) | Docker Compose **opsional** mulai Bagian III (Keycloak, PostgreSQL Next.js, Redis, Mailpit, `grafana/otel-lgtm`) dengan port tergeser agar tidak bentrok dengan backend handbook. |
| [scripts](scripts/) | `generate-kerangka.mjs`, `silabus-data.mjs`, dan `cek-lingkungan.ps1`. |

Setiap track terbagi menjadi enam bagian ditambah capstone:

| Bagian | Modul | Topik |
|---|---|---|
| I · Fondasi framework | 01–07 | Anatomi & mental model rendering, komponen/control flow, reactivity & side effect, DI/sharing, routing, forms & validasi, async/concurrent patterns |
| II · State, data & UI | 08–12 | Client state & FSM, integrasi API & caching (TanStack Query / Cache Components / HttpClient), Tailwind CSS & WCAG 2.2 AA, SSE/WebSocket real-time, performa rendering |
| III · Production-ready | 13–17 | Auth OIDC PKCE/BFF, XSS/CSRF/CSP/UU PDP, unit & integration testing (Vitest/MSW), Playwright E2E & CI budget, Error boundaries & OpenTelemetry |
| IV · Arsitektur skala besar | 18–21 | Feature-Sliced Design / Colocation / Nx boundaries, Design Patterns, Monorepo shared UI (Turborepo/Nx), Micro-Frontends & Strangler Fig |
| V · DevOps & operasi | 22–24 | Multi-stage Docker & runtime config, CI/CD & supply chain + OpenFeature, CDN caching & PWA/Offline-first |
| VI · Integrasi & topik khusus | 25–30 | i18n IDR & WIB/WITA/WIT, integrasi AI/LLM streaming, serta 4 modul pendalaman khas masing-masing track |

---

## Cara memakai materi

Mulailah dari **00-fondasi**. Bagian ini mengajarkan web platform, HTML/CSS, JavaScript, dan TypeScript strict secara utuh sekali saja sehingga ketiga track tidak menduplikasi materi bahasa. Setelah fondasi, pilih jalur yang sesuai kebutuhan Anda:

```mermaid
flowchart LR
    F["00 · Fondasi bersama"] --> P{"Pilih jalur"}
    P -->|"satu track"| T1["Bagian I–VI + Capstone (React, Next.js, atau Angular)"]
    P -->|"lintas track"| T3["Bagian N di tiga track lalu Bagian N+1"]
    T1 --> C["04 · Perbandingan & ADR"]
    T3 --> C
```

Estimasi total satu track lengkap (termasuk fondasi dan 5 milestone capstone) sekitar **262 jam** (±197 jam tanpa fondasi); rincian per modul ada di [SILABUS.md](SILABUS.md).

> [!NOTE]
> **Edisi sebelumnya (v1):** handbook 25 bab edisi awal (React 19+ & Angular v19+ side-by-side) tetap tersimpan utuh pada Git tag [`v1-react-angular-handbook`](https://github.com/mumaralfajar/frontend-engineering-handbook/tree/v1-react-angular-handbook) di repository ini.

---

## Versi baseline (dicek Desember 2026)

| Aspek | `00-fondasi` | `01-react` | `02-nextjs` | `03-angular` |
|---|---|---|---|---|
| Runtime & Package Manager | Node.js 26 LTS · pnpm 10+ | Node.js 26 LTS · pnpm 10+ | Node.js 26 LTS · pnpm 10+ | Node.js 26 LTS · pnpm 10+ |
| Bahasa | TypeScript 7.0 | TypeScript 7.0 | TypeScript 7.0 | TypeScript 6.0 (`>=6.0 <6.1`, peer dep Angular 22) |
| Stack utama | HTML5, CSS3, Vite 8 | React 19.3 + Vite 8 | Next.js 16.5 (App Router) | Angular 22 (Signals, `OnPush`, Zoneless) |
| Testing | Vitest 5 | Vitest 5, RTL, MSW 3, Playwright 1.66 | Vitest 5, RTL, MSW 3, Playwright 1.66 | Vitest 5, Harness, Playwright 1.66 |

Detail stack lengkap tersedia di [RENCANA-KURIKULUM.md bagian 4](RENCANA-KURIKULUM.md#4-stack-lengkap-per-track-disesuaikan-dengan-karakter-ekosistem).

---

## Mulai cepat

1. **Siapkan tool.** Ikuti [SETUP.md](SETUP.md) untuk memasang Git, Node.js 26 LTS, pnpm 10+, dan VS Code. Modul `00-fondasi` sampai Bagian II berjalan **tanpa Docker**.
2. **Cek lingkungan:**

   ```powershell
   # PowerShell 7
   pwsh -NoProfile -File .\scripts\cek-lingkungan.ps1

   # Windows PowerShell 5.1
   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\cek-lingkungan.ps1
   ```

3. **Mulai belajar:** buka [F01 · Cara kerja browser, HTTP & web platform](00-fondasi/F01-cara-kerja-browser-http-dan-web-platform/README.md) atau telusuri daftar lengkap di [SILABUS.md](SILABUS.md).

---

## Status pengerjaan

Progres per modul (`Belum ditulis`, `Draft`, `Selesai`) dihitung otomatis di [SILABUS.md](SILABUS.md). Total **125 unit materi**: 16 fondasi, 3 × 31 unit track (30 modul + capstone), 9 perbandingan, dan 7 lampiran (saat ini **125 Selesai**, **0 Draft**, dan **0 Belum ditulis**).

| Fase | Isi | Unit ditulis | Status |
|---|---|---|---|
| 0 | Transisi repo, kurikulum, panduan penulisan, setup, template, generator, infra opsional, 3 track README, 3 spesifikasi capstone, glosarium awal, CI | 3 track + 3 capstone + 1 lampiran | Selesai |
| 1 | `00-fondasi` (F01–F16) | 16 modul | Selesai (16/16) |
| 2 | Bagian I × 3 track (+ Capstone M1) | 21 modul + Capstone M1 | Selesai (React 7/7 + Capstone M1; Next.js 7/7 + Capstone M1; Angular 7/7 + Capstone M1) |
| 3 | Bagian II × 3 track (+ Capstone M2) | 15 modul + Capstone M2 | Selesai (React 5/5 + Capstone M2; Next.js 5/5 + Capstone M2; Angular 5/5 + Capstone M2) |
| 4 | Bagian III × 3 track (+ Capstone M3) | 15 modul + Capstone M3 | Selesai (React 5/5 + Capstone M3; Next.js 5/5 + Capstone M3; Angular 5/5 + Capstone M3) |
| 5 | Bagian IV × 3 track | 12 modul | Selesai (React 4/4; Next.js 4/4; Angular 4/4) |
| 6 | Bagian V × 3 track (+ Capstone M4) | 9 modul | Selesai (React 3/3 + Capstone M4; Next.js 3/3 + Capstone M4; Angular 3/3 + Capstone M4) |
| 7 | Bagian VI × 3 track (+ Capstone M5 final) | 18 modul | Selesai (React 6/6 + Capstone M5 final; Next.js 6/6 + Capstone M5 final; Angular 6/6 + Capstone M5 final) |
| 8 | `04-perbandingan` & sisa `05-lampiran` + audit konsistensi menyeluruh | 9 modul + 6 lampiran | Selesai (04-perbandingan 9/9; 05-lampiran 7/7; audit menyeluruh lulus) |

---

## Untuk penulis

- Baca [PANDUAN-PENULISAN.md](PANDUAN-PENULISAN.md), [template modul](_template/README-modul.md), dan [template folder kode](_template/README-kode.md).
- Generator kerangka & verifikasi integritas Markdown:

  ```powershell
  node scripts/generate-kerangka.mjs --check
  node .github/scripts/verify-markdown.mjs
  ```

- Verifikasi lokal menyeluruh untuk proyek `kode/`, seluruh 424 proyek `solusi/`, dan 109 skrip `uji.ps1` (CI push/PR memakai *path-filtering* berbasis `git diff` — perubahan dokumentasi `*.md` saja hanya menjalankan cek kerangka & Markdown, sedangkan job `kode/` hanya jalan untuk track yang berubah; job `solusi/` batched dan integration test PostgreSQL M28 tersedia manual lewat `workflow_dispatch`):

  ```powershell
  pwsh -NoProfile -File .\scripts\verify-all-local.ps1 -Scope kode -Track react
  pwsh -NoProfile -File .\scripts\verify-all-local.ps1 -Scope solusi -Track nextjs
  pwsh -NoProfile -File .\scripts\verify-all-local.ps1 -Scope all -Track all
  ```

- Audit lokal pembaruan versi paket baseline (0 biaya CI, membaca versi pinned 3 capstone + driver `pg` Next.js M28 terhadap npm registry):

  ```powershell
  node scripts/check-outdated-versions.mjs
  node scripts/check-outdated-versions.mjs --track=react
  node scripts/check-outdated-versions.mjs --json
  ```

- Jangan mengedit `SILABUS.md` atau `README.md` per bagian secara manual — ubah [scripts/silabus-data.mjs](scripts/silabus-data.mjs) lalu jalankan `node scripts/generate-kerangka.mjs`.

---

## Catatan

- **Data contoh fiktif.** Semua nama orang, perusahaan (`PT Antre Rapi Nusantara`, `PT Nusa Niaga Digital`, `Bank Nusantara Digital`), NIK, NPWP, dan domain `*.test` bersifat fiktif untuk edukasi.
- **Merek dagang.** Nama produk (React, Next.js, Angular, TypeScript, Vite, Node.js, pnpm, Tailwind CSS, TanStack, Playwright, Docker, dan lainnya) adalah milik pemiliknya masing-masing.
- **Kepatuhan & regulasi bersifat edukasi.** Pembahasan UU PDP, transaksi QRIS sandbox, serta alur perbankan disederhanakan untuk latihan teknis dan bukan nasihat hukum.
