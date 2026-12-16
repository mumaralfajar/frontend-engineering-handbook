# Modul 24 · Hosting, CDN Caching & PWA / Offline-First

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian V:** DevOps & Operasi  
**Level:** Lanjut  
**Estimasi:** ±5 jam  
**Prasyarat:** Menguasai Nginx caching, SignalStore, dan perlindungan PII (Modul 14, 22, 23).

> **Ringkasan singkat:** Mengatur strategi hosting dan [Cache-Control](../../../05-lampiran/glosarium.md#cache-control) / [ETag](../../../05-lampiran/glosarium.md#etag) di CDN & Nginx untuk bundel Angular ber-hash, membangun [PWA](../../../05-lampiran/glosarium.md#pwa) enterprise memakai `@angular/service-worker` (`ngsw-config.json`, `provideServiceWorker`, `SwUpdate`), serta merancang antrean outbox offline di [IndexedDB](../../../05-lampiran/glosarium.md#indexeddb) dengan [Idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) (`BR-03`) bebas PII mentah (`BR-04`) untuk kantor cabang di daerah jaringan tidak stabil.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membedakan kebijakan [Cache-Control](../../../05-lampiran/glosarium.md#cache-control) untuk `index.html`/`ngsw.json` (`no-cache`/`no-store`), aset ber-hash (`public, max-age=31536000, immutable`), serta [Vary](../../../05-lampiran/glosarium.md#vary-header) header pada CDN.
2. Mengonfigurasi [Service worker](../../../05-lampiran/glosarium.md#service-worker) Angular (`ngsw-config.json` & `provideServiceWorker`) dengan `assetGroups` (`prefetch`/`lazy`) dan `dataGroups` (`freshness`) sekaligus menangani pembaruan versi via `SwUpdate`.
3. Membangun `OfflineOutboxService` yang menyimpan draf transaksi tervalidasi ketika offline dengan [Idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) unik (`BR-03`) dan menolak penyimpanan NIK mentah di [IndexedDB](../../../05-lampiran/glosarium.md#indexeddb) / browser storage (`BR-04`).
4. Mengenali kelemahan mekanisme legacy HTML Application Cache (AppCache) serta cache-busting query string manual (`?v=123`).

---

## Konsep

### 1. `@angular/service-worker` & CDN Caching

```mermaid
flowchart LR
    A["Request Browser"] --> B{"Asset Ber-hash (.js/.css)?"}
    B -->|"Ya"| C["Cache-Control: immutable (1 Tahun) + NGSW Prefetch"]
    B -->|"index.html / ngsw.json"| D["no-store + SwUpdate Prompt Reload"]
    E["Koneksi Cabang Terputus"] --> F["OfflineOutboxService (Idempotency Key BR-03, Bebas NIK BR-04)"]
```

Dengan `ngsw-config.json`, Service Worker Angular memastikan aset app shell siap dimuat cepat sekaligus mengambil data referensi cabang dengan strategi `freshness` (network-first dengan fallback cache singkat).

### 2. Antrean Outbox Offline yang Aman Regulasi (`BR-03` & `BR-04`)

- **Idempoten (`BR-03`):** Saat jaringan cabang pulih dan antrean dikirim ulang, setiap entri wajib membawa `idempotencyKey` agar retry otomatis tidak memicu transfer ganda.
- **Bebas PII Mentah (`BR-04`):** Jangan pernah menyimpan NIK 16 digit atau data sensitif nasabah dalam plaintext di browser offline storage; tolak jika terdeteksi pola 16 digit NIK.

### Legacy Bridge Note

Aplikasi web perbankan jadul sering mengandalkan `<html manifest="app.appcache">` (Application Cache) yang terkenal sering mengunci pengguna selamanya di versi HTML usang, atau memakai `?v=20220101` manual di `<script src>`. `@angular/service-worker` bersama content-hash bawaan `@angular/build` meniadakan seluruh masalah cache macet tersebut secara standar.

---

## Contoh implementasi

1. **Konfigurasi Service Worker** (`kode/ngsw-config.json`, `kode/src/app/app.config.ts`): Mendefinisikan `assetGroups` (`app` prefetch, `assets` lazy) serta mendaftarkan `provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode() })`.
2. **OfflineOutboxService** (`kode/src/app/core/offline-outbox.service.ts`): Antrean Signal offline dengan deduplikasi `idempotencyKey` (`BR-03`), penjagaan PII NIK (`BR-04`), dan `flushWhenOnline`.
3. **Verifikasi Vitest 5** (`kode/src/app/app.component.spec.ts`): Menguji penolakan penyimpanan NIK 16 digit (`BR-04`), deduplikasi `idempotencyKey` (`BR-03`), dan replay antrean ketika koneksi kembali online.

---

## Di dunia nyata

Kantor cabang pembantu di wilayah kepulauan sering mengalami putus koneksi VSAT selama beberapa menit saat petugas menginput data antrean. Tanpa offline outbox ber-[Idempotency key](../../../05-lampiran/glosarium.md#idempotency-key), petugas harus mengetik ulang formulir atau berisiko mengirim transaksi kembar saat koneksi menyala kembali.

---

## Latihan

1. **Latihan 1 (`solusi/latihan-1/`):** Implementasikan validator `ngsw-config.json` (`validateNgswConfig`) untuk memastikan `index: '/index.html'` dan `assetGroups` valid.
2. **Latihan 2 (`solusi/latihan-2/`):** Bangun pemilih kebijakan [Cache-Control](../../../05-lampiran/glosarium.md#cache-control) & `ETag` CDN (`resolveCdnCachePolicy`) untuk aset statis, manifest, dan API.
3. **Latihan 3 (`solusi/latihan-3/`):** Rancang fungsi enqueue outbox murni (`enqueueOfflineDraft`) yang menegakkan `BR-03` dan `BR-04`.
4. **Latihan 4 (`solusi/latihan-4/`):** Implementasikan penentu prompt reload `SwUpdate` (`shouldPromptReload`) untuk event `VERSION_READY`.

---

## Bacaan lanjutan

- [Angular Docs: Service Worker & PWA](https://angular.dev/ecosystem/service-workers)
- [MDN: HTTP Caching](https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching)

---

## Checkpoint capstone

- [x] `@angular/service-worker` dan antrean outbox offline tervalidasi terpasang pada [Capstone FinCore Portal Milestone M4](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 23: CI/CD, Security & Feature Flags](../23-cicd-supply-chain-security-dan-feature-flags/README.md) · [Bagian V: DevOps & Operasi](../README.md) · [Modul 25: Internationalization & Multi-Timezone →](../../bagian-6-integrasi-dan-topik-khusus/25-internationalization-format-indonesia-dan-multi-timezone/README.md) · [Silabus](../../../SILABUS.md)
