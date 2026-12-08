# Bab 22: Hands-On Labs & Tantangan Arsitektur

> **Bagian:** 06 — Latihan, Referensi & Evaluasi | **Level:** Pemula → Architect | **Prasyarat:** [Bab 01](../01-fondasi/01-web-platform-dan-browser-internals.md)–[Bab 21](../05-studi-kasus/21-perbandingan-keputusan-teknis-dan-framework-selection-guide.md) | **Estimasi Praktik:** 15–25 jam total

[Daftar Isi](../README.md) | [← Bab 21: Perbandingan Keputusan Teknis & Selection Guide](../05-studi-kasus/21-perbandingan-keputusan-teknis-dan-framework-selection-guide.md) | [Bab Berikutnya: Panduan Solusi & Review Labs →](./23-panduan-solusi-dan-review-labs.md)

---

## Cara Menggunakan Modul Labs Ini

Membaca teori tidak cukup untuk membangun intuisi production. Sepuluh lab berikut disusun dalam **4 Tier Progresif** yang mencerminkan tugas nyata engineer di perusahaan teknologi. Kerjakan di React 19+ dan Angular v19+ secara berdampingan, lalu bandingkan hasilnya dengan [Bab 23: Panduan Solusi & Code Review Labs](./23-panduan-solusi-dan-review-labs.md).

### Setup Sandbox Lokal Cepat (React 19+ & Angular v19+)

```bash
mkdir labs-workspace && cd labs-workspace

# 1. Buat workspace praktik React 19 + TypeScript + Router + Virtualizer + Vitest + MSW
pnpm create vite labs-react --template react-ts
cd labs-react
pnpm add @tanstack/react-query @tanstack/react-virtual react-router react-hook-form zod @hookform/resolvers
pnpm add -D vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom msw
cd ..

# 2. Buat workspace praktik Angular v19+ (Standalone + Zoneless + pnpm konsisten tanpa campur lockfile)
# Catatan: `--experimental-zoneless` pada Angular v19 menjadi `--zoneless` pada Angular v20.2+
pnpm dlx @angular/cli@19 new labs-angular --package-manager=pnpm --routing --style=css --ssr=false --experimental-zoneless
cd labs-angular
pnpm exec ng add @angular/cdk
pnpm add @ngrx/signals @tanstack/angular-query-experimental
# Catatan testing: `ng new` v19 memakai Karma/Jasmine secara default; untuk menjalankan spec Vitest + MSW,
# pasang `@analogjs/vitest-angular` (v19) atau builder `@angular/build:unit-test` (v20+), `@testing-library/angular`, & `msw`.
```

```mermaid
flowchart LR
    T1["Tier 1: Pemula (Lab 1-2) JS/TS & Komposisi UI"] --> T2["Tier 2: Menengah (Lab 3-5) Signals/Hooks, Async, Forms"]
    T2 --> T3["Tier 3: Lanjut (Lab 6-8) Cache, Auth Queue, Perf & MSW Test"]
    T3 --> T4["Tier 4: Architect (Lab 9-10) System Design, Offline & Migrasi"]
```

---

## Rubrik Penilaian Umum Semua Lab

| Dimensi Evaluasi | Bobot | Kriteria Lulus Standar Production |
| :--- | :---: | :--- |
| **Type Safety & Domain Modeling** | 20% | Nol `any`, memakai *Discriminated Union* / *Branded Types*, strict null handling. |
| **Arsitektur & Pemisahan Tanggung Jawab** | 20% | UI bersih dari fetch mentah/business rules kompleks; boundary jelas. |
| **Edge-Case Resilience** | 25% | Tahan race condition, double-click, pembatalan request, empty/error states, dan memory leak cleanup. |
| **Performa & Aksesibilitas (A11y)** | 20% | Semantic HTML, `aria-invalid`/`aria-live`, keyboard nav, minimal re-render/virtualization. |
| **Testing & Verifikasi** | 15% | Tersedia unit/integration test dengan skenario sukses & gagal (MSW/Vitest). |

---

## Tier 1 — Fondasi JS/TS & Arsitektur Komponen

### Lab 1: Resilient Async Fetch Utility & State Machine (Framework-Agnostic TS)
- **Bab Terkait**: [Bab 02](../01-fondasi/02-javascript-modern-mendalam.md), [Bab 03](../01-fondasi/03-typescript-untuk-arsitektur-frontend.md)
- **Skenario Bisnis**: Tim membutuhkan helper HTTP ringan untuk panggilan API penting yang dapat dibatalkan baik karena pengguna pindah halaman maupun karena batas waktu (*timeout*) jaringan 3G terlewati, serta mengembalikan state berpola *Finite State Machine*.
- **Persyaratan Teknis**:
  1. Buat fungsi `fetchResourceWithTimeout<T>(url: string, options: { timeoutMs: number; signal?: AbortSignal; validate: (raw: unknown) => T })`.
  2. Gabungkan `externalSignal` dan timeout timer internal (`AbortSignal.any` atau controller manual) lengkap dengan `clearTimeout` di blok `finally` agar tidak ada timer tertinggal.
  3. Kembalikan *Discriminated Union* `FetchResult<T>` (`ok` | `aborted` | `timeout` | `http_error` | `invalid_payload`).
- **Edge Cases Wajib**: Apa yang terjadi bila `externalSignal` sudah dalam status `aborted` *sebelum* fungsi dipanggil? Bagaimana membedakan `AbortError` akibat user cancel vs timeout habis?

### Lab 2: Reusable Compound Alert/Card & Slot Composition
- **Bab Terkait**: [Bab 05](../02-core-side-by-side/05-arsitektur-komponen-dan-template.md), [Bab 13](../03-state-data-dan-rendering/13-styling-design-system-dan-accessibility.md)
- **Skenario Bisnis**: Design system butuh komponen `StatusBanner` yang menerima header, ikon opsional, isi konten kustom, dan slot tombol aksi, dengan varian semantik (`info`, `warning`, `danger`) berbasis Design Tokens CSS Variables.
- **Persyaratan Teknis**:
  - **React Track**: Bangun `StatusBanner` dengan `ref` langsung sebagai prop (tanpa `forwardRef`), `badgeSlot`, `actionsSlot`, dan `children`.
  - **Angular Track**: Bangun standalone `StatusBannerComponent` dengan `input.required()` untuk varian, multi-slot `<ng-content select="[slot=actions]" />`, dan fallback konten default.
- **Edge Cases Wajib**: Varian `danger` harus memakai `role="alert"`, sedangkan `info` memakai `role="status"`.

---

## Tier 2 — Core Side-by-Side: Reactivity, Async & Complex Forms

### Lab 3: Precision Countdown Timer & Derived State Tanpa Effect Abuse
- **Bab Terkait**: [Bab 06](../02-core-side-by-side/06-reactivity-rendering-dan-lifecycle.md)
- **Skenario Bisnis**: Halaman pembayaran QRIS membutuhkan penghitung mundur 15 menit yang mendukung tombol *Pause*, *Resume*, *Reset*, dan menampilkan persentase waktu tersisa serta peringatan visual saat kurang dari 60 detik.
- **Persyaratan Teknis**:
  - **React Track**: Gunakan `useState` + `useEffect` (dengan cleanup interval & hindari *stale closure*). Persentase dan status peringatan dihitung *inline* saat render tanpa `useEffect` tambahan.
  - **Angular Track**: Gunakan `signal`, `computed`, `effect((onCleanup) => ...)` atau `DestroyRef`, siap berjalan dalam mode **Zoneless** (`ChangeDetectionStrategy.OnPush`).
- **Edge Cases Wajib**: Tekan *Pause* lalu *Resume* berulang kali jangan pernah menciptakan dua `setInterval` paralel; saat komponen di-unmount di tengah jalan, interval wajib mati.

### Lab 4: Race-Condition-Free Typeahead Search & Idempotent Submit Button
- **Bab Terkait**: [Bab 10](../02-core-side-by-side/10-asynchronous-programming-dan-rxjs-vs-async.md)
- **Skenario Bisnis**: Halaman katalog admin memiliki input pencarian SKU dengan debounce 300ms dan tombol "Proses Pengiriman" per baris.
- **Persyaratan Teknis**:
  - **React Track**: Implementasikan pembatalan request lama via `AbortController`, jaga responsivitas input dengan `useDeferredValue`, serta cegah double-click submit pada tombol proses dengan state locking + `idempotencyKey`.
  - **Angular Track**: Gunakan `toObservable` → `debounceTime(300)` → `distinctUntilChanged` → **`switchMap`** (dengan `catchError` di *inner pipe*!) → `toSignal` untuk pencarian, dan **`exhaustMap`** untuk tombol aksi submit + `takeUntilDestroyed`.
- **Edge Cases Wajib**: Simulasikan request pencarian ke-1 lambat (900ms) dan request ke-2 cepat (100ms) — hasil ke-1 haram menimpa ke-2! Error `500` pada satu pencarian tidak boleh mematikan pencarian berikutnya.

### Lab 5: Multi-Step Onboarding Form (Dynamic Array, Cross-Field & Async Check)
- **Bab Terkait**: [Bab 08](../02-core-side-by-side/08-routing-dan-navigasi-enterprise.md), [Bab 09](../02-core-side-by-side/09-forms-dan-validasi-kompleks.md)
- **Skenario Bisnis**: Onboarding merchant 3 langkah:
  - Step 1: Nama Toko, Email Bisnis (validasi async ke `/api/check-email` apakah sudah dipakai), Tanggal Mulai & Tanggal Berakhir Promo (cross-field: akhir >= mulai).
  - Step 2: Daftar Rekening Bank Dinamis (minimal 1 rekening, maksimal 3; tombol tambah/hapus).
  - Step 3: Ringkasan data & checkbox persetujuan syarat ketentuan.
- **Persyaratan Teknis**:
  - **React Track**: **React Hook Form + Zod + `useFieldArray`**.
  - **Angular Track**: **Typed Reactive Forms (`NonNullableFormBuilder`) + `FormArray` + `AsyncValidatorFn` + Cross-Field `ValidatorFn`**.
- **Edge Cases Wajib**: Pengguna tidak bisa lanjut dari Step 1 ke Step 2 jika async validator email masih `pending` atau invalid; kembali ke Step 1 dari Step 2 tidak menghapus isian sebelumnya; tambahkan *Unsaved Changes Guard* saat pengguna mencoba menutup/pindah rute.

---

## Tier 3 — Data Layer, Security Queue, Performance & Testing

### Lab 6: Anti-Corruption Layer + Optimistic Mutation dengan Rollback
- **Bab Terkait**: [Bab 11](../03-state-data-dan-rendering/11-state-management-dan-arsitektur-data.md), [Bab 12](../03-state-data-dan-rendering/12-integrasi-api-realtime-dan-backend.md)
- **Skenario Bisnis**: Halaman manajemen inventaris menerima DTO backend dengan field *snake_case* (`sku_code`, `stock_qty`, `unit_price_cents`) yang harus diubah menjadi Domain Model *camelCase*. Pengguna dapat menekan tombol "+1 Stok" secara instan (*optimistic*).
- **Persyaratan Teknis**:
  - Buat mapper ACL murni (`mapInventoryDtoToDomain`) dan parser **RFC 9457 (penerus RFC 7807)**.
  - **React Track**: Gunakan **TanStack Query** (`useMutation` dengan `onMutate`, `cancelQueries`, `onError` rollback, dan `onSettled` invalidate).
  - **Angular Track**: Gunakan **NgRx SignalStore** atau **`@tanstack/angular-query-experimental`** dengan mekanisme snapshot & rollback identik.
- **Edge Cases Wajib**: Ketika server membalas `409 Conflict (Out of sync)`, angka stok di UI harus kembali persis ke angka sebelum klik optimistik dan menampilkan notifikasi error yang jelas.

### Lab 7: Single-Flight Silent Refresh Queue & RBAC/ABAC Guarding
- **Bab Terkait**: [Bab 15](../04-keamanan-kualitas-dan-enterprise/15-authentication-authorization-dan-frontend-security.md)
- **Skenario Bisnis**: Dashboard memuat 4 widget API paralel saat halaman dibuka. Jika access token kedaluwarsa, keempat request mengembalikan `401` hampir bersamaan. Selain itu, tombol "Approve Payout" hanya muncul bagi user dengan permission `PAYOUT_APPROVE` yang bukan pembuat payout tersebut (*Four-Eyes Principle*).
- **Persyaratan Teknis**:
  - **React Track**: Factory `createAuthFetchClient` (*Promise single-flight mutex* SSR-safe + `skipAuth` + trusted-origin check) + `<PermissionGate requires="PAYOUT_APPROVE" allowed={payout.makerId !== user.id}>`.
  - **Angular Track**: DI-scoped `TokenRefreshCoordinatorService` (`refreshInFlight$` + `shareReplay({ bufferSize: 1, refCount: true })` + `finalize()`) + `HttpInterceptorFn` dengan `SKIP_AUTH`/`IS_AUTH_RETRY` + structural directive `*appHasPermission`.
- **Edge Cases Wajib**: Verifikasi dengan mock server bahwa meskipun 4 request gagal `401` sekaligus, endpoint `/auth/refresh` hanya dipanggil **tepat 1 kali**, dan jika refresh ikut gagal `401`, seluruh antrean dibersihkan bersih tanpa *infinite hang* lalu pengguna diarahkan ke `/login`.

### Lab 8: High-Volume Virtualized Ledger (10.000 Rows) + Web Worker + MSW Test
- **Bab Terkait**: [Bab 14](../03-state-data-dan-rendering/14-ssr-meta-framework-dan-performa-web.md), [Bab 16](../04-keamanan-kualitas-dan-enterprise/16-testing-quality-engineering-dan-observability.md)
- **Skenario Bisnis**: Auditor keuangan membuka tabel berisi 10.000 catatan transaksi, mengetik filter deskripsi secara real-time, dan sistem diuji secara otomatis.
- **Persyaratan Teknis**:
  1. Gunakan *List Virtualization* (`@tanstack/react-virtual` atau `@angular/cdk/scrolling`).
  2. Pindahkan komputasi filtering/agregasi total dari 10.000 item ke **Web Worker** (atau gunakan `useDeferredValue` / Signal batching terukur) agar main thread tidak mengalami *Long Task > 50ms*.
  3. Tulis test integrasi menggunakan **Vitest + Testing Library + MSW** untuk alur pencarian dan kondisi server error `503`.
- **Edge Cases Wajib**: Pastikan tinggi baris stabil agar tidak terjadi *scroll jump*, dan saat query filter tidak cocok satu pun, tampilkan *empty state* yang diumumkan oleh `aria-live="polite"`.

---

## Tier 4 — System Design & Architecture Challenges

### Lab 9: System Design — Multi-Tenant SaaS Analytics & Offline-First Field App
- **Bab Terkait**: [Bab 17](../04-keamanan-kualitas-dan-enterprise/17-arsitektur-folder-design-patterns-dan-clean-frontend.md), [Bab 18](../04-keamanan-kualitas-dan-enterprise/18-enterprise-scale-monorepo-microfrontends-dan-devops.md), [Bab 21](../05-studi-kasus/21-perbandingan-keputusan-teknis-dan-framework-selection-guide.md)
- **Skenario Bisnis**: Kamu ditunjuk sebagai Principal Frontend Architect untuk merancang dua modul perusahaan dalam satu monorepo: (A) Dashboard Analitik SaaS Multi-Tenant publik/B2B dengan tema white-label dinamis per tenant, dan (B) Aplikasi Inspeksi Lapangan yang tetap bisa mengisi form + foto saat sinyal internet hilang total di lokasi tambang lalu menyinkronkan data otomatis saat online kembali.
- **Deliverables yang Diminta**:
  1. Dokumen **ADR Pemilihan Framework** (apakah keduanya pakai React, keduanya pakai Angular, atau berbagi shared domain libraries di Nx?) lengkap dengan Scorecard.
  2. Diagram arsitektur (Mermaid) aliran data **Outbox Queue IndexedDB + Service Worker** beserta penanganan konflik sinkronisasi (*Idempotency Key* & *Version Conflict*).
  3. Rancangan struktur folder FSD/Nx beserta aturan `@nx/enforce-module-boundaries` atau `eslint-plugin-boundaries`.

### Lab 10: Legacy Migration & Production DevOps Pipeline
- **Bab Terkait**: [Bab 18](../04-keamanan-kualitas-dan-enterprise/18-enterprise-scale-monorepo-microfrontends-dan-devops.md), [Bab 21](../05-studi-kasus/21-perbandingan-keputusan-teknis-dan-framework-selection-guide.md)
- **Skenario Bisnis**: Perusahaan memiliki portal monolit lama (React 16 Class Components + Redux klasik *atau* Angular v12 NgModules + Zone.js) yang di-build terpisah 3 kali untuk Dev, Staging, dan Prod. Kamu diminta memimpin modernisasi tanpa menghentikan rilis fitur bisnis.
- **Deliverables yang Diminta**:
  1. Rencana fase migrasi bertahap berbasis **Strangler Fig Pattern** & codemod/schematics selama 3 kuartal (termasuk KPI keberhasilan per fase).
  2. Multi-stage `Dockerfile` (non-root `nginx-unprivileged` UID 101 di port 8080) + konfigurasi `nginx.conf` dengan caching immutable untuk aset, `no-store`/`no-cache` untuk `index.html` dan `/assets/env.js`.
  3. Mekanisme **Runtime Config** agar 1 container image dapat menerima URL API & Keycloak berbeda saat startup di Kubernetes/Docker (`/tmp/env.js` via `alias`), plus workflow GitHub Actions lengkap (Lint, Typecheck, Audit, Unit, Build, Playwright E2E).

---

## Lampiran Starter Kontrak & Checklist Verifikasi Mandiri

Gunakan kontrak dasar ini sebagai titik awal agar solusi React dan Angular kamu memiliki struktur data yang konsisten saat dikerjakan maupun diuji:

```typescript
// Starter TypeScript Contracts untuk Lab 1, Lab 4, Lab 6, dan Lab 7

// Lab 1: State Machine Output
export type FetchResult<T> =
  | { status: "ok"; data: T }
  | { status: "aborted" }
  | { status: "timeout" }
  | { status: "http_error"; httpStatus: number }
  | { status: "invalid_payload"; message: string };

// Lab 6: Kontrak DTO Backend (snake_case) -> Domain Model Frontend (camelCase)
export interface InventoryItemDto {
  sku_code: string;
  product_name: string;
  stock_qty: number;
  unit_price_cents: number;
}

export interface InventoryItem {
  sku: string;
  name: string;
  stock: number;
  unitPriceIDR: number;
}

// Lab 7: Kontrak RBAC + ABAC Payout
export interface PayoutRecord {
  id: string;
  amountIDR: number;
  makerId: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
}
```

### Checklist Verifikasi Sebelum Membuka Panduan Solusi ([Bab 23](./23-panduan-solusi-dan-review-labs.md))

1. **Zero `any` & `tsc --noEmit` lulus** di bawah pengaturan `strict: true` dan `noUncheckedIndexedAccess: true`.
2. **Cleanup terverifikasi**: Pada Lab 3 (Timer), Lab 4 (Typeahead), dan Lab 8 (Worker/MSW), pastikan tidak ada timer, `AbortController`, subscription RxJS, maupun Web Worker yang tetap hidup setelah komponen di-unmount/destroy.
3. **Resiliensi Error & Double-Click**: Pada Lab 4, Lab 6, dan Lab 7, uji secara eksplisit kondisi HTTP `401`, `409 Conflict`, dan `500/503` serta klik cepat berulang pada tombol mutasi.
4. **Aksesibilitas Keyboard & Screen Reader**: Semua form, banner, dan daftar di Lab 2, 5, dan 8 dapat dinavigasi hanya memakai keyboard (`Tab`/`Shift+Tab`/`Enter`) dengan atribut `role` dan `aria-*` yang tepat.

### Matriks Test Cases Wajib per Lab (Tier 1–3)

| Lab | Skenario Sukses (Happy Path) | Skenario Edge Case / Failure Wajib Diuji |
| :---: | :--- | :--- |
| **Lab 1** | Mengembalikan `{ status: "ok", data }` ketika JSON sesuai skema sebelum timeout. | Signal sudah `aborted` di awal; timeout memicu `{ status: "timeout" }`; JSON invalid memicu `{ status: "invalid_payload" }`. |
| **Lab 2** | Merender slot `badge`, konten utama, dan tombol `actions` dengan token warna semantik. | Varian `danger` memakai `role="alert"`; `info` memakai `role="status"`; fallback tampil saat konten kosong. |
| **Lab 3** | Timer berkurang tepat 1/detik, persentase dan warning `< 60s` akurat. | Pause → Resume 5x tidak menciptakan interval ganda; unmount di tengah jalan membersihkan `setInterval`. |
| **Lab 4** | Debounce 300ms meredam ketikan cepat; klik proses hanya mengeksekusi 1 POST. | Request ke-1 (900ms) tidak menimpa Request ke-2 (100ms); HTTP `500` tidak mematikan pencarian berikutnya. |
| **Lab 5** | Wizard 3 step sukses submit seluruh array rekening + persetujuan. | Step 1 tidak bisa lanjut saat async validator `pending`; pindah mundur tidak menghapus data; guard mencegah tutup tab saat dirty. |
| **Lab 6** | Stok naik instan secara optimistik dan sinkron dengan respons `200`. | Server membalas `409 Conflict` → angka stok otomatis rollback tepat ke nilai sebelum klik + pesan error tampil. |
| **Lab 7** | 4 widget mendapat data dengan token valid; tombol Approve muncul untuk Checker lain. | 4 request gagal `401` paralel → `/auth/refresh` hanya terpanggil **1x**; Maker tidak melihat tombol Approve pada payout miliknya sendiri. |
| **Lab 8** | 10.000 baris di-scroll mulus tanpa lag; filter di Worker mengembalikan hasil akurat. | Filter hasil 0 item mengumumkan empty state di `aria-live="polite"`; MSW HTTP `503` menampilkan tombol retry. |

### Struktur Direktori Latihan yang Disarankan

```text
labs-workspace/
├── shared-contracts/          # Kontrak TypeScript & handler MSW yang dibagi React & Angular
├── labs-react/src/labs/       # Implementasi React 19 + Vitest (*.test.tsx)
├── labs-angular/src/app/labs/ # Implementasi Angular v19+ Zoneless (*.spec.ts)
└── architecture-adrs/         # Dokumen Markdown & diagram Mermaid untuk Lab 9 dan Lab 10
```

---

[Daftar Isi](../README.md) | [← Bab 21: Perbandingan Keputusan Teknis & Selection Guide](../05-studi-kasus/21-perbandingan-keputusan-teknis-dan-framework-selection-guide.md) | [Bab Berikutnya: Panduan Solusi & Review Labs →](./23-panduan-solusi-dan-review-labs.md)
