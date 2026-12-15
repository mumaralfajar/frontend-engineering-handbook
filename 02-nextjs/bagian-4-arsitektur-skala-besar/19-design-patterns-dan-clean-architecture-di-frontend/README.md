# Modul 19 · Design Patterns & Clean Architecture di Frontend

**Level:** Lanjut  
**Estimasi:** ±4 jam  
**Prasyarat:** Memahami batas FSD (`entities/`, `features/`, `server/dal/`) dan Server Actions pada Modul 06 & 18.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Memisahkan domain use-case murni dan Strategy pattern pembayaran (QRIS vs Virtual Account) ke lapisan bebas framework agar 100% dapat diuji di Vitest tanpa runtime Next.js.
2. Menghubungkan Data Access Layer (`server-only`) sebagai adapter Repository Port dengan transformasi DTO ketat (`BR-04`).
3. Membangun Facade [Server Actions](../../../05-lampiran/glosarium.md#server-actions) dan adapter UI untuk menjaga komponen React tetap ramping dan konsisten.
4. Memigrasi logika bisnis yang tersebar langsung di `getServerSideProps` atau API route handler legacy ke use-case domain yang bersih.

---

## 1. Memisahkan Domain Use-Case dari Adapter App Router

Ketika aturan diskon, biaya admin QRIS, dan validasi stok ditulis langsung di dalam fungsi `POST` Route Handler atau `page.tsx`, mengubah satu aturan bisnis berarti menyentuh kode HTTP/React dan memaksa test bergantung pada framework.

Dengan Clean Architecture di [`kode/src/domain/`](kode/src/domain/checkout-usecase.ts):

```mermaid
flowchart LR
    UI["PaymentSelector (Client Island)"] -->|"FormData"| Facade["payment-facade.ts (Server Action)"]
    Facade -->|"Zod 4 + Port"| UseCase["executeCheckoutUseCase (Pure Domain)"]
    UseCase --> Strategy["PaymentStrategy (QRIS / VA)"]
    Repo["catalog-repository.ts (server-only)"] -.->|"Implementasi Port"| UseCase
```

- **Domain (`src/domain/`):** Berisi `PaymentStrategy` dan `executeCheckoutUseCase` yang hanya bergantung pada interface `CatalogPricePort` serta angka integer IDR (`BR-01`, `BR-02`).
- **Adapter Server (`src/server/` & `src/app/actions/`):** Mengimplementasikan port memakai `"server-only"` repository serta memvalidasi input browser lewat Zod 4 sebelum memanggil use-case.

---

## 2. Strategy Pattern untuk Metode Pembayaran QRIS & Virtual Account

NusaMarket mendukung pembayaran QRIS (biaya admin Rp 0, masa berlaku 15 menit) dan Virtual Account bank (biaya admin Rp 2.500, masa berlaku 180 menit). Alih-alih menumpuk `if/else` di berbagai komponen, [`kode/src/domain/payment-strategy.ts`](kode/src/domain/payment-strategy.ts) membungkus setiap metode ke dalam `PaymentStrategy`.

Menambah metode pembayaran baru (misalnya e-wallet) cukup dengan menambah satu entri strategi baru tanpa memodifikasi alur checkout utama.

> [!WARNING]
> **Jebakan:** Jangan membiarkan komponen Client menentukan `adminFeeIdr` atau `unitPriceIdr` lalu mengirimnya ke Server Action. Strategy dan Repository Port harus dieksekusi di sisi server melalui Facade Server Action (`BR-01`).

> [!IMPORTANT]
> **Di production:** Dokumentasikan keputusan pemisahan Domain Port vs Adapter App Router dalam sebuah [ADR](../../../05-lampiran/glosarium.md#adr) singkat agar seluruh tim mengetahui ke mana aturan bisnis baru harus diletakkan tanpa mengotori folder `src/app/`.

---

## 3. Jembatan Legacy: Logika Bisnis di `getServerSideProps`

Pada proyek Pages Router lama, tim sering menulis query database, kalkulasi diskon, dan pembentukan HTML di dalam satu fungsi `getServerSideProps` sepanjang ratusan baris.

Di App Router Next.js 16, ekstrak kalkulasi bisnis murni ke `src/domain/`, bungkus query ke `src/server/` (`"server-only"`), dan biarkan Server Component atau Server Action bertindak hanya sebagai adapter tipis.

---

## Latihan

1. **Latihan 1 — Strategy Pattern Metode Pembayaran (`solusi/latihan-1`):** Implementasikan strategi perhitungan biaya admin integer IDR untuk `QRIS`, `VA`, dan `EWALLET`.
2. **Latihan 2 — Repository Port & Use-Case Bebas Framework (`solusi/latihan-2`):** Buat use-case pesanan yang menerima `PriceLookupPort` via dependency injection dan dapat diuji di Vitest tanpa Next.js.
3. **Latihan 3 — Facade Server Action Bertipe Discriminated Result (`solusi/latihan-3`):** Bungkus eksekusi use-case ke dalam fungsi Facade yang mengembalikan `{ ok: true, data } | { ok: false, error }`.
4. **Latihan 4 — Refactor `getServerSideProps` Legacy (`solusi/latihan-4`):** Ekstrak kalkulasi diskon anggota dari payload `getServerSideProps` lama menjadi fungsi domain murni.

Jalankan seluruh verifikasi modul ini lewat PowerShell:

```powershell
.\kode\uji.ps1
```

---

## Checkpoint capstone

- [x] Pola Clean Architecture (domain use-case murni terpisah dari adapter App Router + Strategy pembayaran + Repository Port `server-only`) diterapkan pada [Capstone NusaMarket Milestone M4](../../capstone-nusamarket/README.md).

---

← [18 · Arsitektur folder, Feature-Sliced Design & boundaries](../18-arsitektur-folder-feature-sliced-design-dan-boundaries/README.md) · [Bagian IV](../README.md) · [Silabus](../../../SILABUS.md) · [20 · Monorepo, shared design system & tooling](../20-monorepo-shared-design-system-dan-tooling/README.md) →
