# Modul 30 · Angular CLI Schematics, Custom Builders & CDK Overlay Architecture

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian VI:** Integrasi & Topik Khusus  
**Level:** Lanjut  
**Estimasi:** ±4 jam  
**Prasyarat:** Menguasai Angular CLI, Standalone component, serta [ARIA](../../../05-lampiran/glosarium.md#aria) dari Modul 10, 20, dan 29.

> **Ringkasan singkat:** Membangun custom Angular Schematics untuk menegakkan standar generator fitur di tim perbankan besar, memahami arsitektur Angular Architect dan `@angular/build:application` berbasis [esbuild](../../../05-lampiran/glosarium.md#esbuild) beserta custom plugin, serta merancang lapisan dialog/popover enterprise memakai `@angular/cdk/overlay` dan `ComponentPortal` dengan posisi dinamis, scroll strategy, stacking modal aman, dan kepatuhan [ARIA](../../../05-lampiran/glosarium.md#aria).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Merancang custom Angular Schematics yang menghasilkan kerangka komponen Standalone `OnPush`, layanan, dan berkas uji Vitest sesuai standar tim FinCore.
2. Memahami arsitektur Angular Architect dan builder modern `@angular/build:application` berbasis [esbuild](../../../05-lampiran/glosarium.md#esbuild) untuk menyuntikkan transformasi build secara aman.
3. Mengelola `@angular/cdk/overlay` (`Overlay`, `ComponentPortal`, `GlobalPositionStrategy`, dan `ScrollStrategy`) untuk modal bertumpuk tanpa memicu masalah `z-index` atau `overflow: hidden`.
4. Menjaga aksesibilitas panel overlay (`role="dialog"`, `aria-modal="true"`) dan pembersihan `OverlayRef.dispose()` guna mencegah kebocoran memori DOM.

---

## Konsep

### 1. Custom Schematics, `@angular/build:application` & CDK Overlay

```mermaid
flowchart LR
    A["Custom Schematic (ng generate)"] --> B["Fitur Standalone + OnPush + Spec Vitest"]
    C["@angular/build:application (esbuild)"] --> D["Plugin Build Terstruktur & Bundle Ringan"]
    E["FincoreOverlayService"] --> F["Overlay.create() + ComponentPortal + ScrollStrategy.block()"]
```

- **Standardisasi via Schematics:** Daripada mengandalkan copy-paste folder fitur yang sering melupakan `OnPush` atau aturan batas modul, schematic menghasilkan blueprint yang konsisten sejak detik pertama.
- **Arsitektur CDK Overlay:** Overlay menempelkan `ComponentPortal` ke `cdk-overlay-container` di root `document.body`, sehingga dialog konfirmasi transfer tidak pernah terpotong oleh container `overflow: hidden` milik parent card.

### 2. Custom Builders di Era esbuild

Builder `@angular/build:application` memakai [esbuild](../../../05-lampiran/glosarium.md#esbuild) dan Vite sehingga jauh lebih cepat dibanding pipeline lama. Kustomisasi dilakukan lewat plugin esbuild ringan yang mendeklarasikan `name` dan `setup(build)` secara eksplisit.

### Legacy Bridge Note

Workspace Angular lama sering memakai `@angular-builders/custom-webpack` untuk menambal konfigurasi Webpack secara ad-hoc (misalnya plugin aset atau loader kustom), yang kerap rusak setiap kali versi Angular CLI naik. Di Angular 22, builder standar `@angular/build:application` sudah mencakup optimasi CSS, TypeScript 6, dan Vite dev server secara native.

---

## Di dunia nyata

Pada organisasi frontend perbankan dengan puluhan squad paralel:
- **Generator fitur internal:** Setiap modul baru langsung memiliki `*.component.ts` (`OnPush`), `*.service.ts`, dan `*.spec.ts` yang memenuhi konvensi penamaan FinCore.
- **Stacking modal aman:** Ketika petugas membuka dialog konfirmasi transaksi di atas drawer detail CIF, `OverlayRef` CDK mengelola urutan layer dan mengembalikan fokus ke pemicu saat `dispose()` dipanggil.

---

## Latihan

1. **Latihan 1 (`solusi/latihan-1/`):** Implementasikan `generateFeatureSchematicFiles` untuk menghasilkan daftar path dan isi template komponen Standalone `OnPush`.
2. **Latihan 2 (`solusi/latihan-2/`):** Bangun `validateEsbuildPluginContract` yang memverifikasi kontrak plugin builder (`name` kebab-case dan hook `setup`).
3. **Latihan 3 (`solusi/latihan-3/`):** Rancang `computeOverlayStackZIndex` untuk menghitung lapisan `z-index` modal bertumpuk secara deterministik.
4. **Latihan 4 (`solusi/latihan-4/`):** Implementasikan `selectCdkScrollStrategy` untuk memilih strategi scroll (`block`, `reposition`, atau `close`) sesuai jenis overlay.

---

## Bacaan lanjutan

- [Angular Docs: Authoring Schematics](https://angular.dev/tools/cli/schematics)
- [Angular CDK: Overlay Overview](https://material.angular.io/cdk/overlay/overview)

---

## Checkpoint capstone

- [x] Blueprint fitur terstruktur, arsitektur `@angular/build:application`, dan integrasi CDK A11y/Overlay siap dipakai di [Capstone FinCore Portal Milestone M5](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 29: Migrasi Angular Klasik → Standalone/Zoneless](../29-migrasi-angular-klasik-ke-standalone-signals-dan-zoneless/README.md) · [Bagian VI: Integrasi & Topik Khusus](../README.md) · [Capstone FinCore Portal →](../../capstone-fincore-portal/README.md) · [Silabus](../../../SILABUS.md)
