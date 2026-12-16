# Modul 28 · Dynamic Forms, Approval Workflow UI & Enterprise Data Grid

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian VI:** Integrasi & Topik Khusus  
**Level:** Lanjut  
**Estimasi:** ±5 jam  
**Prasyarat:** Menguasai Typed Reactive Forms, Signals, [FSM](../../../05-lampiran/glosarium.md#fsm), serta standar [WCAG](../../../05-lampiran/glosarium.md#wcag) & [ARIA](../../../05-lampiran/glosarium.md#aria) dari Modul 06, 08, dan 10.

> **Ringkasan singkat:** Membangun Dynamic Forms berbasis skema JSON di atas Typed Reactive Forms untuk konfigurasi produk perbankan, merancang UI workflow persetujuan multi-tahap (`Maker -> Checker -> Verifier`, `BR-01`) berbasis [FSM](../../../05-lampiran/glosarium.md#fsm) yang auditable, serta menyusun arsitektur enterprise data grid dengan pagination/sorting sisi server, kolom pinned, inline edit, [Virtualization](../../../05-lampiran/glosarium.md#virtualization), dan navigasi keyboard penuh ([ARIA](../../../05-lampiran/glosarium.md#aria)).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membangun `DynamicFormBuilderService` untuk mengubah skema JSON produk finansial menjadi `FormGroup` beserta validator sinkron secara deterministik.
2. Memodelkan mesin status persetujuan berjenjang (`Maker -> Checker -> Verifier`) berbasis [FSM](../../../05-lampiran/glosarium.md#fsm) yang menjamin pemisahan tugas (`BR-01`) dan menghasilkan audit trail.
3. Merancang komponen enterprise data grid dengan sorting dan pagination berbasis [Signal](../../../05-lampiran/glosarium.md#signal), kolom pinned, serta dukungan inline edit.
4. Menerapkan navigasi keyboard (`ArrowDown`, `ArrowUp`) dan atribut `role="grid"` / `aria-selected` sesuai standar [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA.

---

## Konsep

### 1. JSON-Driven Dynamic Forms & Approval FSM (`BR-01`)

```mermaid
flowchart LR
    A["Skema JSON Produk"] --> B["DynamicFormBuilderService (FormGroup)"]
    B --> C["Draft Maker"]
    C --> D["Submitted Maker (Actor A)"]
    D --> E["Checked Checker (Actor B != A)"]
    E --> F["Verified Final (Actor C != B)"]
```

- **Skema JSON sebagai kontrak:** Produk kredit atau deposito memiliki aturan bidang yang sering berubah tanpa rilis kode. `DynamicFormBuilderService` membaca array definisi field (`key`, `required`, `min`) lalu merakit validator Reactive Forms secara terstruktur.
- **Pemisahan aktor `BR-01`:** Mesin status menolak transisi apabila petugas Checker sama dengan Maker, atau Verifier sama dengan Checker, dan mencatat setiap transisi ke log audit.

### 2. Enterprise Data Grid & Navigasi Keyboard

Untuk ribuan baris transaksi cabang, grid tidak memuat seluruh data sekaligus ke DOM: gunakan [Virtualization](../../../05-lampiran/glosarium.md#virtualization) atau pagination sisi server, pisahkan kolom kunci (`cifId`) sebagai pinned column, dan berikan fokus baris melalui `ArrowDown`/`ArrowUp` agar operator back-office dapat meninjau antrean tanpa mouse.

### Legacy Bridge Note

Sistem perbankan lama kerap membangkitkan form lewat string HTML dinamis yang rawan bug tipe, atau mengikat seluruh aplikasi pada library data grid komersial raksasa berlisensi mahal hanya untuk kebutuhan tabel sortir dan inline edit sederhana. Dengan Typed Reactive Forms, Angular Signals, dan CDK Table/Virtualization, tim memiliki kendali penuh atas ukuran bundel dan aksesibilitas.

---

## Di dunia nyata

Pada meja operasional FinCore, tim produk sering meluncurkan skema kredit baru dengan bidang syarat tambahan, sementara tim audit mewajibkan alur Maker-Checker-Verifier:
- **Zero-downtime product launch:** Backend mengirim skema JSON baru, dan UI langsung me-render field serta validasi min/wajib secara konsisten.
- **Aksesibilitas operator:** Petugas verifikasi menelusuri puluhan baris antrean mutasi dengan tombol panah keyboard serta melihat status `aria-selected` yang terbaca screen reader.

---

## Latihan

1. **Latihan 1 (`solusi/latihan-1/`):** Implementasikan `buildDynamicFieldValidators` untuk memvalidasi nilai bidang berdasarkan metadata skema JSON (`required`, `min`).
2. **Latihan 2 (`solusi/latihan-2/`):** Bangun `transitionApprovalStage` dengan penegakan `BR-01` (aktor Maker, Checker, dan Verifier wajib berbeda).
3. **Latihan 3 (`solusi/latihan-3/`):** Rancang `queryGridPage` untuk melakukan sorting dan pagination deterministik di sisi data grid.
4. **Latihan 4 (`solusi/latihan-4/`):** Implementasikan `resolveNextGridRowIndex` untuk navigasi keyboard `ArrowDown`/`ArrowUp` dalam batas jumlah baris.

---

## Bacaan lanjutan

- [Angular Docs: Dynamic Forms](https://angular.dev/guide/forms/dynamic-forms)
- [WAI-ARIA Authoring Practices: Grid Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/grid/)

---

## Checkpoint capstone

- [x] JSON-driven Dynamic Forms, approval workflow multi-tahap `BR-01`, serta enterprise data grid dengan navigasi keyboard penuh terpasang di [Capstone FinCore Portal Milestone M5](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 27: RxJS & Reactive Architecture](../27-rxjs-dan-reactive-architecture-mendalam-finansial/README.md) · [Bagian VI: Integrasi & Topik Khusus](../README.md) · [Modul 29: Migrasi Angular Klasik → Standalone/Zoneless →](../29-migrasi-angular-klasik-ke-standalone-signals-dan-zoneless/README.md) · [Silabus](../../../SILABUS.md)
