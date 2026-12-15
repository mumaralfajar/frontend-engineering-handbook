# Modul 21 · Micro-Frontends & Migrasi Legacy (Strangler Fig)

**Level:** Lanjut  
**Estimasi:** ±5 jam  
**Prasyarat:** Memahami routing App Router, `proxy.ts`, dan arsitektur monorepo pada Bagian I–IV.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Memecah aplikasi raksasa menjadi beberapa aplikasi Next.js independen melalui [Next.js Multi-Zones](../../../05-lampiran/glosarium.md#nextjs-multi-zones) (`rewrites` dan `assetPrefix`).
2. Mengelola berbagi cookie sesi antar-zone dan membedakan hard navigation (`<a>`) lintas zone vs soft navigation (`<Link>`) di dalam satu zone.
3. Merancang strategi migrasi Strangler Fig dari SPA/Pages Router lama menuju Next.js App Router rute demi rute lengkap dengan rollback instan.
4. Membandingkan pola Multi-Zones dengan [micro-frontends](../../../05-lampiran/glosarium.md#micro-frontends) runtime ([Module Federation](../../../05-lampiran/glosarium.md#module-federation)) serta memigrasi aplikasi Pages Router monolitik raksasa.

---

## 1. Arsitektur Next.js Multi-Zones (`rewrites` & `assetPrefix`)

Ketika organisasi NusaMarket tumbuh menjadi beberapa tim otonom — tim Storefront (`/`), tim Editorial (`/editorial`), dan tim Checkout (`/checkout`) — menyatukan semuanya ke satu deploy monolitik membuat waktu build membengkak.

Dengan **Next.js Multi-Zones**, setiap tim memiliki deployment Next.js masing-masing sementara zona utama meneruskan trafik melalui `rewrites()` di [`kode/next.config.ts`](kode/next.config.ts):

```mermaid
flowchart TD
    User["Browser (nusamarket.test)"] -->|"GET /products"| Main["Zone Utama: Storefront (/)"]
    User -->|"GET /editorial/*"| Rewrites["rewrites() -> https://editorial.nusamarket.test"]
    User -->|"GET /editorial-static/_next/*"| EditorialAssets["assetPrefix: /editorial-static"]
    Main -.->|"Cookie Domain=.nusamarket.test (HttpOnly)"| Rewrites
```

> [!WARNING]
> **Jebakan:** Jangan lupa mengatur `assetPrefix` unik (misalnya `/editorial-static`) pada zone sekunder! Tanpa `assetPrefix` terpisah, permintaan chunk `/_next/static/*` milik zone editorial akan nyasar ke server zone utama dan gagal 404.

---

## 2. Hard Navigation vs Soft Navigation & Berbagi Sesi Cookie

Pada [`kode/src/components/zone-link.tsx`](kode/src/components/zone-link.tsx) dan [`kode/src/lib/multi-zones.ts`](kode/src/lib/multi-zones.ts):

- **Intra-zone (`/` -> `/products`):** Gunakan `<Link>` Next.js agar menikmati soft navigation + prefetch SPA yang instan.
- **Cross-zone (`/` -> `/editorial/jejak-kopi-gayo`):** Wajib memakai tag `<a>` native (hard navigation) karena router client Storefront tidak memiliki pohon rute milik zone Editorial.
- **Sesi terpadu:** Terbitkan `HttpOnly; SameSite=Lax; Path=/` cookie pada domain induk (`.nusamarket.test`) sehingga seluruh zone membaca sesi pengguna yang sama secara aman.

---

## 3. Strategi Strangler Fig dari Legacy SPA / Pages Router

Migrasi big-bang sangat berisiko untuk aplikasi e-commerce yang sudah menghasilkan transaksi harian. Dengan pola **Strangler Fig** (`resolveStranglerTarget` di [`kode/src/lib/multi-zones.ts`](kode/src/lib/multi-zones.ts)):

1. Mulai dengan menempatkan proxy/rewrites di depan aplikasi lama.
2. Pindahkan satu per satu rute bernilai tinggi (misalnya `/products`, lalu `/articles`) ke Next.js App Router baru.
3. Jika ditemukan regresi kritis di production, cukup hapus prefix rute tersebut dari daftar `migratedPrefixes` untuk melakukan rollback instan ke aplikasi lama tanpa deploy ulang kode.

> [!IMPORTANT]
> **Di production:** Pertimbangkan Multi-Zones hanya jika tim benar-benar membutuhkan siklus rilis terpisah antar-domain bisnis. Untuk tim kecil/menengah, satu repo Turborepo (Modul 20) lebih sederhana daripada memelihara beberapa deployment Next.js terpisah.

---

## 4. Jembatan Legacy: Monolit Pages Router Raksasa

Aplikasi Pages Router monolitik dengan ratusan halaman sering memiliki waktu build 20+ menit dan konflik merge harian.

Memecahnya memakai Multi-Zones atau memigrasikannya bertahap via Strangler Fig ke App Router memotong waktu build per tim menjadi hitungan detik tanpa menghentikan pengembangan fitur baru.

---

## Latihan

1. **Latihan 1 — Detector Konflik `rewrites` & `assetPrefix` (`solusi/latihan-1`):** Buat fungsi validator konfigurasi Multi-Zones yang menolak zone sekunder tanpa `assetPrefix` unik.
2. **Latihan 2 — Klasifikasi Soft `<Link>` vs Hard `<a>` (`solusi/latihan-2`):** Implementasikan pengklasifikasi navigasi intra-zone vs lintas-zone untuk mencegah kerusakan client router.
3. **Latihan 3 — Validator Cookie Sesi Subdomain (`solusi/latihan-3`):** Pastikan header `Set-Cookie` antar-zone memiliki `HttpOnly`, `SameSite=Lax`, dan `Path=/`.
4. **Latihan 4 — Router Strangler Fig & Rollback (`solusi/latihan-4`):** Buat fungsi penentu target upstream (`app-router` vs `legacy-spa`) berdasarkan daftar prefix termigrasi.

Jalankan seluruh verifikasi modul ini lewat PowerShell:

```powershell
.\kode\uji.ps1
```

---

## Checkpoint capstone

- [x] Strategi batas arsitektur antar-domain, kesiapan integrasi Multi-Zones, serta panduan pemecahan modul tanpa bottleneck tim disiapkan pada [Capstone NusaMarket Milestone M4](../../capstone-nusamarket/README.md).

---

← [20 · Monorepo, shared design system & tooling](../20-monorepo-shared-design-system-dan-tooling/README.md) · [Bagian IV](../README.md) · [Silabus](../../../SILABUS.md) · [22 · Containerization, multi-stage Docker & runtime config](../../bagian-5-devops-dan-operasi/22-containerization-multistage-docker-dan-runtime-config/README.md) →
