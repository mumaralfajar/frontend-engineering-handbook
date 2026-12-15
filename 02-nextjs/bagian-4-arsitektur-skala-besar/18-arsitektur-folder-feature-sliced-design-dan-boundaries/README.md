# Modul 18 · Arsitektur Folder, Feature-Sliced Design & Boundaries

**Level:** Lanjut  
**Estimasi:** ±5 jam  
**Prasyarat:** Memahami batas Server/Client Component, DAL (`server-only`), dan piramida test pada Bagian I–III.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menjaga `src/app/` tetap tipis sebagai routing shell App Router sementara logika fitur ditempatkan pada lapisan `src/features/`, `src/entities/`, dan `src/server/dal/`.
2. Menerapkan konsep [Feature-Sliced Design (FSD)](../../../05-lampiran/glosarium.md#fsd) serta Public API (`index.ts`) tanpa mengorbankan [tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking) atau mencampur kode server ke Client bundle.
3. Menegakkan aturan ketergantungan import lintas lapisan melalui pemeriksaan otomatis (`scripts/check-boundaries.mjs`).
4. Memigrasi folder `utils/` monolitik warisan yang mencampur fungsi server dan client menjadi boundary arsitektur yang bersih.

---

## 1. Menjaga `src/app/` Tetap Tipis

Di aplikasi Next.js berskala besar seperti NusaMarket, menaruh seluruh logika filter, kalkulasi harga, serta pemanggilan database di dalam `src/app/**/page.tsx` menyebabkan file rute cepat membengkak dan sulit diuji terpisah.

Pola kolokasi yang sehat memisahkan tanggung jawab menjadi empat lapisan tegas:

```mermaid
flowchart TD
    App["src/app/ (Routing Shell: page.tsx, layout.tsx)"] --> Features["src/features/ (Alur fitur bisnis & UI)"]
    App --> DAL["src/server/dal/ (server-only Data Access Layer)"]
    Features --> Entities["src/entities/ (Model domain & formatter murni)"]
    DAL --> Entities
```

| Lapisan | Boleh Meng-import | Dilarang Meng-import |
|---|---|---|
| `src/app/` | `features/`, `entities/`, `server/dal/` | Detail internal non-Public-API |
| `src/features/` | `entities/` dan utilitas shared | `app/` maupun `features/` lain secara internal |
| `src/entities/` | Tipe & helper murni internal | `features/`, `app/`, `server/dal/` |
| `src/server/dal/` | `entities/` + modul server (`server-only`) | Komponen `"use client"` |

---

## 2. Disiplin Public API (`index.ts`) & Anti-Pola Barrel File

Setiap slice pada `src/entities/product/` atau `src/features/catalog-filter/` hanya boleh diakses dari luar melalui berkas [`index.ts`](kode/src/entities/product/index.ts) sebagai Public API eksplisit.

Namun, hati-hati terhadap [barrel file](../../../05-lampiran/glosarium.md#barrel-file) `export *` raksasa yang mencampur komponen `"use client"` dengan fungsi `"server-only"` dalam satu `index.ts`. Jika file Client meng-import satu tipe dari barrel yang sama, bundler bisa menarik modul server dan menggagalkan build.

> [!WARNING]
> **Jebakan:** Jangan pernah mengekspor ulang fungsi `"server-only"` dan komponen `"use client"` dari satu `index.ts` yang sama. Pisahkan pintu masuk `src/server/dal/` dari Public API slice UI/domain.

---

## 3. Penegakan Boundary Otomatis di CI

Kesepakatan arsitektur tidak cukup ditulis di dokumen; ia harus ditegakkan otomatis di CI. Pada [`kode/scripts/check-boundaries.mjs`](kode/scripts/check-boundaries.mjs), skrip memindai seluruh berkas di `src/` untuk memastikan:

1. Berkas `src/entities/**` tidak meng-import dari `src/features/**` atau `src/app/**`.
2. Berkas yang ditandai `"use client"` tidak meng-import apa pun dari `src/server/dal/**`.

> [!IMPORTANT]
> **Di production:** Jalankan pemeriksaan boundary (`pnpm run lint:boundaries` atau aturan ESLint `eslint-plugin-boundaries`) di pre-commit dan CI agar pelanggaran arah ketergantungan gagal sebelum review PR.

---

## 4. Jembatan Legacy: Folder `utils/` Campuran Server/Client

Pada proyek lama, pengembang sering membuang seluruh helper ke satu `src/utils/helpers.ts` berisi campuran formatter rupiah, fungsi `cookies()`, dan helper DOM browser.

Di Next.js 16 App Router, pecah file tersebut menjadi:

- Helper murni tanpa I/O -> `src/entities/` atau `src/shared/`.
- Helper akses database/secret/cookie -> `src/server/dal/` bertanda `"server-only"`.
- Helper DOM/interaksi browser -> di dalam slice `src/features/` atau komponen `"use client"`.

---

## Latihan

1. **Latihan 1 — Validator Arah Ketergantungan FSD (`solusi/latihan-1`):** Buat fungsi pemeriksa aturan import antar-lapisan (`app` -> `features` -> `entities` -> `shared`) yang menolak import terbalik.
2. **Latihan 2 — Detektor Pelanggaran Boundary Server/Client (`solusi/latihan-2`):** Implementasikan pemeriksa yang mendeteksi file `"use client"` yang mencoba meng-import modul dari `server/dal`.
3. **Latihan 3 — Auditor Barrel File Lintas Boundary (`solusi/latihan-3`):** Buat fungsi audit statis yang menandai penggunaan `export *` berisiko pada barrel file campuran.
4. **Latihan 4 — Klasifikasi Migrasi `utils/` Monolitik (`solusi/latihan-4`):** Tulis fungsi pengklasifikasi simbol dari file `utils/` legacy ke target `server/dal`, `entities`, atau `client-feature`.

Jalankan seluruh verifikasi modul ini lewat PowerShell:

```powershell
.\kode\uji.ps1
```

---

## Checkpoint capstone

- [x] Struktur kode memisahkan `app/` tipis dari `features/`, `entities/`, dan `server/dal/` dengan penegakan aturan import lintas boundary pada [Capstone NusaMarket Milestone M4](../../capstone-nusamarket/README.md).

---

← [17 · Error handling, observability & monitoring web](../../bagian-3-production-ready/17-error-handling-observability-dan-monitoring-web/README.md) · [Bagian IV](../README.md) · [Silabus](../../../SILABUS.md) · [19 · Design patterns & clean architecture di frontend](../19-design-patterns-dan-clean-architecture-di-frontend/README.md) →
