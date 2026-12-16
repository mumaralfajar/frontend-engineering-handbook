# Modul 29 · Migrasi Angular Klasik (NgModules / Zone.js → Standalone / Signals / Zoneless)

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian VI:** Integrasi & Topik Khusus  
**Level:** Lanjut  
**Estimasi:** ±4 jam  
**Prasyarat:** Menguasai [Standalone component](../../../05-lampiran/glosarium.md#standalone-component), [Signal](../../../05-lampiran/glosarium.md#signal), dan mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless) dari Modul 01–04.

> **Ringkasan singkat:** Merancang migrasi inkremental aplikasi Angular klasik berbasis `NgModule` dan [NgZone / Zone.js](../../../05-lampiran/glosarium.md#ngzone) menuju arsitektur Angular 22 berbasis [Standalone component](../../../05-lampiran/glosarium.md#standalone-component), [Signal input](../../../05-lampiran/glosarium.md#signal-input), control flow `@if`/`@for`, serta [Zoneless](../../../05-lampiran/glosarium.md#zoneless) tanpa big-bang rewrite yang berisiko menghentikan operasional.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menjalankan schematic migrasi resmi Angular CLI (`standalone`, `control-flow`, `inject`, `signal-input-migration`) secara berurutan pada codebase enterprise.
2. Menghilangkan ketergantungan [NgZone / Zone.js](../../../05-lampiran/glosarium.md#ngzone) secara bertahap dan memverifikasi kesiapan komponen terhadap mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless).
3. Menyusun peta peningkatan versi bertahap dari Angular v16–v18 menuju Angular v22 sambil menjaga fitur bisnis tetap rilis ke produksi.
4. Mengelola masa koeksistensi hibrid antara library berbasis `NgModule` lama dan komponen Standalone baru melalui `importProvidersFrom`.

---

## Konsep

### 1. Urutan Schematic Resmi & Peta Upgrade Bertahap

```mermaid
flowchart LR
    A["v16-v18 (NgModule + Zone.js)"] --> B["ng generate @angular/core:standalone"]
    B --> C["ng generate @angular/core:control-flow"]
    C --> D["ng generate @angular/core:signal-input-migration"]
    D --> E["v22 Zoneless + OnPush + Signals"]
```

- **Migrasi satu tahap per PR:** Menjalankan seluruh schematic sekaligus pada ribuan berkas menyulitkan code review. Pisahkan per domain fitur: konversi `standalone`, lalu `@if`/`@for`, lalu `inject()`, baru `input()`/`model()`.
- **Kesiapan Zoneless:** Sebelum menghapus `zone.js` dari `polyfills`, pastikan setiap komponen tidak lagi memutasi properti biasa di callback asinkron eksternal tanpa Signal atau `ChangeDetectorRef.markForCheck()`.

### 2. Koeksistensi Hibrid

Selama transisi, aplikasi `bootstrapApplication` tetap dapat memakai provider dari modul legacy menggunakan `importProvidersFrom(LegacyAuthModule)` sebelum modul tersebut dipecah tuntas.

### Legacy Bridge Note

Tim sering terjebak pada dua ekstrem: membiarkan aplikasi terkunci selamanya di Angular v15 dengan `NgModule` raksasa, atau menjanjikan rewrite total selama enam bulan yang akhirnya gagal di tengah jalan. Pendekatan Strangler Fig di dalam satu repositori memungkinkan halaman baru langsung memakai Signals dan Zoneless sementara modul lama dimigrasikan per kuartal.

---

## Di dunia nyata

Pada sistem core banking internal FinCore yang telah berjalan lebih dari lima tahun:
- **Audit otomatis sebelum PR merge:** `MigrationReadinessService` memindai sisa `@NgModule`, `*ngIf`, `@Input()`, dan `NgZone.run` di modul yang baru disentuh.
- **Keuntungan terukur:** Menghapus `zone.js` memangkas ukuran bundel awal sekaligus menghasilkan stack trace error produksi yang bersih di observability.

---

## Latihan

1. **Latihan 1 (`solusi/latihan-1/`):** Implementasikan `detectLegacyAngularPatterns` untuk mendeteksi `@NgModule`, `*ngIf`, `@Input()`, dan `NgZone`.
2. **Latihan 2 (`solusi/latihan-2/`):** Bangun `planUpgradePath` untuk menghasilkan daftar hop versi mayor bertahap menuju Angular 22.
3. **Latihan 3 (`solusi/latihan-3/`):** Rancang `evaluateZonelessCompatibility` guna menilai kesiapan komponen sebelum `zone.js` dihapus.
4. **Latihan 4 (`solusi/latihan-4/`):** Implementasikan `generateCliMigrationCommands` yang menyusun urutan perintah schematic CLI Angular.

---

## Bacaan lanjutan

- [Angular Docs: Standalone Migration](https://angular.dev/reference/migrations/standalone)
- [Angular Docs: Zoneless Change Detection](https://angular.dev/guide/zoneless)

---

## Checkpoint capstone

- [x] Seluruh komponen dan service di [Capstone FinCore Portal Milestone M5](../../capstone-fincore-portal/README.md) menggunakan Standalone, Signals, `OnPush`, dan Zoneless tanpa ketergantungan `NgModule` atau `zone.js`.

---

**Navigasi:** [← Modul 28: Dynamic Forms & Enterprise Data Grid](../28-dynamic-forms-approval-workflow-dan-enterprise-data-grid/README.md) · [Bagian VI: Integrasi & Topik Khusus](../README.md) · [Modul 30: CLI Schematics, Builders & CDK Overlay →](../30-angular-cli-schematics-custom-builders-dan-cdk-overlay/README.md) · [Silabus](../../../SILABUS.md)
