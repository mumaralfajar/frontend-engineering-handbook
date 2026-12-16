# Modul 12 · Performa Rendering & Pengalaman Pengguna

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian II:** State, Data & UI  
**Level:** Menengah  
**Estimasi:** ±5 jam  
**Prasyarat:** Menguasai Angular Zoneless, CDK, dan SignalStore (Modul 01–11).

> **Ringkasan singkat:** Mengoptimalkan responsivitas ([INP](../../../05-lampiran/glosarium.md#inp), [LCP](../../../05-lampiran/glosarium.md#lcp), [CLS](../../../05-lampiran/glosarium.md#cls)) di Angular 22 lewat deferred views (`@defer` dengan trigger `on viewport`, `on interaction`, `on idle`), [Virtualization](../../../05-lampiran/glosarium.md#virtualization) `@angular/cdk/scrolling` untuk daftar ribuan mutasi FinCore, serta pengantar `@angular/ssr` Hybrid Rendering ([Event replay](../../../05-lampiran/glosarium.md#event-replay), [TransferState](../../../05-lampiran/glosarium.md#transfer-state), dan [Incremental hydration](../../../05-lampiran/glosarium.md#incremental-hydration)).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Memecah bundel komponen non-kritis secara deklaratif memakai blok `@defer (on interaction)` / `@defer (on viewport)` lengkap dengan `@placeholder` dan `@loading` untuk menurunkan ukuran bundel awal ([Code splitting](../../../05-lampiran/glosarium.md#code-splitting)).
2. Mengoptimalkan metrik [INP](../../../05-lampiran/glosarium.md#inp) (`<= 200 ms`) pada aplikasi [Zoneless](../../../05-lampiran/glosarium.md#zoneless) + `OnPush` dengan menghindari kerja DOM berlebih.
3. Me-render daftar 5.000–10.000 baris mutasi rekening tanpa lag menggunakan `CdkVirtualScrollViewport` (`*cdkVirtualFor`) dari `@angular/cdk/scrolling`.
4. Memilih strategi Hybrid Rendering `@angular/ssr` (`RenderMode.Server`, `RenderMode.Prerender`, `RenderMode.Client`) beserta [TransferState](../../../05-lampiran/glosarium.md#transfer-state) dan [Incremental hydration](../../../05-lampiran/glosarium.md#incremental-hydration).
5. Mengenali pola tuning legacy (`zone-flags.ts` dan preloading seluruh modul di awal aplikasi).

---

## Konsep

### 1. Deferred Views (`@defer`) & Virtual Scrolling

Menampilkan grafik analitik atau 10.000 baris mutasi sekaligus saat halaman pertama dibuka membebani CPU browser teller cabang. Dengan menggabungkan `@defer (on interaction)` dan `CdkVirtualScrollViewport`:

```mermaid
flowchart LR
    A["Initial Load FinCore"] --> B["CdkVirtualScrollViewport (Render hanya ~15 baris aktif)"]
    A --> C["@placeholder (Ringan, 0 JS panel analitik)"]
    C -->|"Klik / Interaksi"| D["@defer Load AuditSummaryPanelComponent"]
```

### 2. Pengantar `@angular/ssr` Hybrid Rendering

Di Angular 22, satu aplikasi bisa menggabungkan mode render per rute:
- **`RenderMode.Prerender`:** Halaman panduan atau login statis di-generate saat build.
- **`RenderMode.Server`:** Halaman yang butuh data awal cepat dengan [TransferState](../../../05-lampiran/glosarium.md#transfer-state) agar klien tidak melakukan fetch ganda.
- **`RenderMode.Client`:** Portal internal FinCore di belakang autentikasi sesi sensitif.
- **`withIncrementalHydration()` & `withEventReplay()`:** Menahan hydration komponen `@defer (hydrate on interaction)` dan memutar ulang klik user yang terjadi sebelum JS selesai diunduh.

### Legacy Bridge Note

Pada project Angular lama berbasis `Zone.js` dan `NgModule`, tim performa biasanya menyetel `__Zone_disable_requestAnimationFrame = true` di `zone-flags.ts` serta mengatur `PreloadAllModules` di `RouterModule.forRoot(...)`. Di Angular 22 Zoneless, `zone-flags.ts` tidak lagi relevan, dan lazy loading per komponen maupun `@defer` jauh lebih presisi.

---

## Contoh implementasi

1. **Lazy Panel via `@defer`** (`kode/src/app/audit-summary-panel.component.ts`): Panel ringkasan risiko yang hanya diunduh dan di-render ketika dipicu interaksi.
2. **Virtual Scrolling 5.000 Mutasi** (`kode/src/app/app.component.ts`): Memakai `ScrollingModule` (`cdk-virtual-scroll-viewport` dengan `itemSize="40"`) dan blok `@defer (on interaction; prefetch on idle)`.
3. **Verifikasi `DeferBlockBehavior`** (`kode/src/app/app.component.spec.ts`): Menguji transisi `@defer` lewat `fixture.getDeferBlocks()` (`Placeholder -> Complete`) serta memverifikasi bahwa DOM hanya me-render sebagian kecil dari 5.000 baris mutasi.

---

## Di dunia nyata

Perangkat PC teller di kantor cabang bank sering memiliki RAM terbatas. Tanpa [Virtualization](../../../05-lampiran/glosarium.md#virtualization) dan `@defer`, membuka riwayat mutasi 6 bulan (10.000+ node DOM) menyebabkan browser membeku beberapa detik dan memicu [INP](../../../05-lampiran/glosarium.md#inp) di atas ambang batas Core Web Vitals.

---

## Latihan

1. **Latihan 1 (`solusi/latihan-1/`):** Implementasikan kalkulator jendela slice virtual (`computeVirtualWindow`) untuk daftar 10.000 baris mutasi.
2. **Latihan 2 (`solusi/latihan-2/`):** Bangun klasifikator anggaran performa [INP](../../../05-lampiran/glosarium.md#inp) (`classifyInpBudget`) sesuai ambang `200 ms` dan `500 ms`.
3. **Latihan 3 (`solusi/latihan-3/`):** Rancang resolver kebijakan `RenderMode` per rute FinCore (`resolveRouteRenderMode`).
4. **Latihan 4 (`solusi/latihan-4/`):** Implementasikan pembuat kunci [TransferState](../../../05-lampiran/glosarium.md#transfer-state) yang aman bebas PII (`createSafeTransferKey`).

---

## Bacaan lanjutan

- [Angular Docs: Deferrable Views (@defer)](https://angular.dev/guide/templates/defer)
- [Angular CDK: Scrolling (Virtual Scroll)](https://material.angular.dev/cdk/scrolling/overview)

---

## Checkpoint capstone

- [ ] Portal mutasi FinCore memakai `@defer` untuk panel non-kritis dan/atau virtual scrolling untuk daftar panjang pada [Capstone FinCore Portal Milestone M2](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 11: Real-time UI & Backpressure](../11-realtime-ui-sse-websocket-dan-backpressure/README.md) · [Bagian II: State, Data & UI](../README.md) · [Modul 13: Autentikasi & Manajemen Sesi →](../../bagian-3-production-ready/13-autentikasi-dan-manajemen-sesi-browser/README.md) · [Silabus](../../../SILABUS.md)
