# Modul 19 · Design Patterns & Clean Architecture di Frontend

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian IV:** Arsitektur Skala Besar  
**Level:** Lanjut  
**Estimasi:** ±4 jam  
**Prasyarat:** Menguasai `InjectionToken`, `SignalStore`, ACL, dan boundaries (Modul 04, 08, 09, 18).

> **Ringkasan singkat:** Menerapkan Clean Architecture secara proporsional di portal **FinCore** Angular 22: memisahkan domain models & aturan murni dari infrastructure/data-access services, menggunakan [Facade pattern](../../../05-lampiran/glosarium.md#facade-pattern) dengan `SignalStore`, [Strategy pattern](../../../05-lampiran/glosarium.md#strategy-pattern) melalui [InjectionToken](../../../05-lampiran/glosarium.md#injection-token) (`multi: true`) untuk kalkulasi biaya transfer (`BI-FAST`, `RTGS`, `SKN`), Adapter mapper DTO, serta memahami kapan komponen cukup mengakses Store langsung tanpa boilerplate berlebihan.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Memisahkan model domain murni FinCore (`BR-02`, `BR-01`) dari detail HTTP/storage di layer infrastructure.
2. Menerapkan [Strategy pattern](../../../05-lampiran/glosarium.md#strategy-pattern) di Angular DI lewat `InjectionToken` bertipe array dengan `multi: true` agar penambahan kanal transfer baru bersifat Open/Closed tanpa menyentuh komponen.
3. Merancang [Facade pattern](../../../05-lampiran/glosarium.md#facade-pattern) tipis yang mengorkestrasi `SignalStore`, Strategy registry, dan Adapter mapper — serta mengenali kapan Facade tidak diperlukan.
4. Menghindari anti-pattern over-engineering warisan backend Java enterprise (10 lapis abstraksi untuk 1 form CRUD sederhana).

---

## Konsep

### 1. Strategy via `InjectionToken` (`multi: true`) & Facade

```mermaid
flowchart LR
    A["TransferComponent"] --> B["TransferCheckoutFacade"]
    B --> C["TRANSFER_FEE_STRATEGIES (InjectionToken multi: true)"]
    B --> D["CoreTransferAdapter (DTO -> Domain)"]
```

Dengan `TRANSFER_FEE_STRATEGIES`, menambahkan jalur transfer baru (misal `QRIS-CROSSBORDER`) cukup mendaftarkan satu provider baru di `app.config.ts` tanpa mengubah `if/else` di komponen maupun di Facade.

### 2. Kapan Pakai Facade vs Akses Store Langsung

- **Akses `SignalStore` langsung:** Bila 1 komponen hanya membaca/mengubah 1 store tanpa koordinasi silang.
- **Tambahkan `Facade`:** Bila satu aksi user harus mengoordinasikan beberapa sumber sekaligus (validasi Strategy biaya + pemanggilan Adapter HTTP + pembaruan `SignalStore`).

### Legacy Bridge Note

Di codebase Angular enterprise lama yang mengadopsi arsitektur Java EE secara mentah-mentah, satu form edit profil nasabah dibungkus dengan `ProfileRepositoryInterface -> ProfileRepositoryImpl -> ProfileUseCase -> ProfileInteractor -> ProfilePresenter -> ProfileFacade -> ProfileViewModel`. Di Angular 22 dengan `SignalStore` dan ACL terfokus, cukup 2–3 lapis bersih (Domain/Strategy, Infrastructure/ACL, UI/Facade) selama batas modulnya jelas.

---

## Contoh implementasi

1. **Strategy Registry `multi: true`** (`kode/src/app/domain/transfer-fee.strategy.ts`): Mendefinisikan `TRANSFER_FEE_STRATEGIES` untuk kanal `BI-FAST` (Rp 2.500), `RTGS` (Rp 30.000), dan `SKN` (Rp 2.900).
2. **CoreTransferAdapter** (`kode/src/app/infrastructure/core-transfer.adapter.ts`): Memetakan DTO core banking ke model domain FinCore bersih (`BR-02`).
3. **TransferCheckoutFacade** (`kode/src/app/facade/transfer-checkout.facade.ts`): Menggabungkan `SignalStore` + `TRANSFER_FEE_STRATEGIES` + `CoreTransferAdapter` untuk menghitung total debit dan mencatat draft.
4. **Verifikasi Vitest 5** (`kode/src/app/app.component.spec.ts`): Memastikan ketiga Strategy di-resolve via `multi: true` dan total biaya dihitung akurat dalam integer Rupiah (`BR-02`).

---

## Di dunia nyata

Saat Bank Indonesia mengubah skema biaya atau menambah kanal kliring baru, codebase tanpa [Strategy pattern](../../../05-lampiran/glosarium.md#strategy-pattern) memaksa developer membedah puluhan `switch (channel)` yang tersebar di banyak komponen. Registrasi plugin lewat `InjectionToken` `multi: true` membuat perubahan terisolasi di satu kelas teruji.

---

## Latihan

1. **Latihan 1 (`solusi/latihan-1/`):** Implementasikan registry Strategy biaya transfer (`resolveTransferFeeIdr`) untuk `BI-FAST`, `RTGS`, dan `SKN` (`BR-02`).
2. **Latihan 2 (`solusi/latihan-2/`):** Bangun Adapter DTO -> Domain (`adaptCoreTransferResponse`) dengan validasi integer Rupiah (`BR-02`) dan masking NIK (`BR-04`).
3. **Latihan 3 (`solusi/latihan-3/`):** Implementasikan [Command pattern](../../../05-lampiran/glosarium.md#command-pattern) sederhana dengan riwayat undo/redo untuk draft otorisasi (`createTransferCommandStack`).
4. **Latihan 4 (`solusi/latihan-4/`):** Buat fungsi heuristik kapan memperkenalkan Facade (`shouldIntroduceFacade`).

---

## Bacaan lanjutan

- [Angular Docs: Dependency Injection & InjectionToken](https://angular.dev/guide/di/dependency-injection-providers)
- [Refactoring.Guru: Facade & Strategy Patterns](https://refactoring.guru/design-patterns)

---

## Checkpoint capstone

- [ ] Domain FinCore memisahkan model/strategy murni dari infrastructure/adapter dan memakai `Facade` + `InjectionToken` secara proporsional pada [Capstone FinCore Portal Milestone M4](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 18: Arsitektur Folder & Boundaries](../18-arsitektur-folder-feature-sliced-design-dan-boundaries/README.md) · [Bagian IV: Arsitektur Skala Besar](../README.md) · [Modul 20: Monorepo & Shared Design System →](../20-monorepo-shared-design-system-dan-tooling/README.md) · [Silabus](../../../SILABUS.md)
