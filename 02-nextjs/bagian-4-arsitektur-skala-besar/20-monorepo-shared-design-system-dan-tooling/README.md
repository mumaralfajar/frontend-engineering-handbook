# Modul 20 · Monorepo, Shared Design System & Tooling

**Level:** Lanjut  
**Estimasi:** ±5 jam  
**Prasyarat:** Memahami FSD boundaries, Tailwind CSS 4.3, dan Clean Architecture pada Modul 10, 18, dan 19.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Merancang [monorepo](../../../05-lampiran/glosarium.md#monorepo) pnpm workspaces + Turborepo untuk berbagi `@nusamarket/ui`, kontrak Zod 4 (`@nusamarket/contracts`), dan utilitas lintas aplikasi Next.js (storefront & portal merchant).
2. Mengonfigurasi `transpilePackages` di `next.config.ts`, pemindaian `@source` Tailwind CSS v4 lintas paket, serta `tsconfig.json` bersama.
3. Menjalankan build, typecheck, dan test paralel lintas paket sesuai grafik dependensi (`dependsOn: ["^build"]`) dengan cache lokal/remote Turborepo.
4. Memigrasi distribusi paket manual (`npm pack` tarball atau `npm link`) menjadi workspace `workspace:*` yang deterministik.

---

## 1. Struktur Monorepo Next.js + Turborepo

Saat tim NusaMarket mengelola storefront publik (`apps/storefront`) dan portal merchant secara paralel, menyalin skema validasi Zod atau komponen harga ke dua repository berbeda memicu ketidaksinkronan kontrak.

```mermaid
flowchart BT
    Contracts["packages/contracts (@nusamarket/contracts: Zod 4 + formatIdr)"] --> UI["packages/ui (@nusamarket/ui: PriceTag)"]
    Contracts --> Storefront["apps/storefront (Next.js 16 + transpilePackages)"]
    UI --> Storefront
```

Di [`kode/pnpm-workspace.yaml`](kode/pnpm-workspace.yaml) dan [`kode/turbo.json`](kode/turbo.json):

- `apps/*` berisi aplikasi Next.js (`@nusamarket/storefront`).
- `packages/*` berisi paket internal (`@nusamarket/contracts`, `@nusamarket/ui`) yang di-link via `"workspace:*"`.
- `turbo.json` mengatur orkestrasi tugas `build` (`dependsOn: ["^build"]`), `typecheck`, dan `test` agar cache hasil build sebelumnya dipakai ulang ketika kode paket tidak berubah.

---

## 2. `transpilePackages` & Pemindaian CSS Tailwind Monorepo

Secara default, Next.js tidak mengompilasi berkas `.ts`/`.tsx` mentah di dalam `node_modules` atau paket workspace eksternal. Dengan menambahkan `transpilePackages: ['@nusamarket/contracts', '@nusamarket/ui']` di [`kode/apps/storefront/next.config.ts`](kode/apps/storefront/next.config.ts), Next.js mengompilasi sumber TypeScript paket internal secara langsung tanpa langkah pre-build tarball yang lambat.

Untuk proyek yang memakai Tailwind CSS v4 di monorepo, tambahkan direktif `@source "../../packages/ui/src";` pada `globals.css` aplikasi agar utilitas CSS dari paket `@nusamarket/ui` ikut terdeteksi saat build.

> [!WARNING]
> **Jebakan:** Mengabaikan `transpilePackages` ketika meng-import komponen JSX mentah dari `packages/ui/src/index.tsx` menyebabkan error compile `Module parse failed: Unexpected token` saat `next build`.

> [!IMPORTANT]
> **Di production:** Aktifkan Turbo Remote Caching di pipeline CI/CD agar perubahan pada satu aplikasi tidak memaksa runner membangun ulang paket internal yang tidak tersentuh.

---

## 3. Jembatan Legacy: Tarball Manual & `npm link`

Sebelum pnpm workspaces dan Turborepo populer, tim sering mempublikasikan tarball lokal (`npm pack` -> `file:../nusamarket-ui.tgz`) atau memakai `npm link` symlink yang mudah rusak saat berpindah branch.

Dengan `workspace:*` di `pnpm-workspace.yaml` + satu `pnpm-lock.yaml` di akar monorepo, versi paket internal selalu sinkron dengan kode sumber terbaru di PR yang sama.

---

## Latihan

1. **Latihan 1 — Validator `transpilePackages` (`solusi/latihan-1`):** Buat fungsi pemeriksa yang memastikan seluruh dependensi internal `@nusamarket/*` di `package.json` aplikasi terdaftar di `transpilePackages` `next.config.ts`.
2. **Latihan 2 — Perencana Grafik Tugas Turborepo (`solusi/latihan-2`):** Implementasikan pengurut topologis tugas (`contracts` -> `ui` -> `storefront`) sesuai aturan `^build`.
3. **Latihan 3 — Generator `@source` Tailwind v4 Monorepo (`solusi/latihan-3`):** Buat helper pembuat direktif `@source` untuk daftar paket UI workspace.
4. **Latihan 4 — Auditor Tarball & `npm link` Legacy (`solusi/latihan-4`):** Tulis fungsi audit `package.json` yang menolak `file:*.tgz` atau `link:` dan merekomendasikan `workspace:*`.

Jalankan seluruh verifikasi modul ini lewat PowerShell:

```powershell
.\kode\uji.ps1
```

---

## Checkpoint capstone

- [ ] Paket bersama (`@nusamarket/ui`, `@nusamarket/contracts`) dikonsumsi di dalam Turborepo memakai `transpilePackages` dan `pnpm-workspace.yaml` pada [Capstone NusaMarket Milestone M4](../../capstone-nusamarket/README.md).

---

← [19 · Design patterns & clean architecture di frontend](../19-design-patterns-dan-clean-architecture-di-frontend/README.md) · [Bagian IV](../README.md) · [Silabus](../../../SILABUS.md) · [21 · Micro-frontends & migrasi legacy (Strangler Fig)](../21-micro-frontends-dan-migrasi-legacy-strangler-fig/README.md) →
