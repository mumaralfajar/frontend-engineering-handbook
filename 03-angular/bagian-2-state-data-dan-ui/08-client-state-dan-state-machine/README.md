# Modul 08 · Client State & State Machine

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian II:** State, Data & UI  
**Level:** Menengah  
**Estimasi:** ±5 jam  
**Prasyarat:** Menguasai Angular Signals, `inject()`, dan RxJS interop (Modul 01–07).

> **Ringkasan singkat:** Merancang manajemen client state di Angular 22 secara bertingkat: **Signal Service** ringan sebagai default untuk shared state fitur lokal, **NgRx SignalStore 22** (`signalStore`, `withState`, `withComputed`, `withMethods`, `rxMethod`) untuk domain terstruktur FinCore, serta pemodelan [State machine](../../../05-lampiran/glosarium.md#fsm) menggunakan [Discriminated union](../../../05-lampiran/glosarium.md#discriminated-union) agar transisi ilegal mustahil terjadi.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Memilih antara [Signal](../../../05-lampiran/glosarium.md#signal) Service ringan dan `@ngrx/signals` [NgRx SignalStore](../../../05-lampiran/glosarium.md#ngrx-signalstore) sesuai kompleksitas fitur.
2. Menyusun store terstruktur memakai `signalStore`, `withState`, `withComputed` ([Derived state](../../../05-lampiran/glosarium.md#derived-state)), `withMethods`, `patchState`, dan `rxMethod`.
3. Memodelkan alur otorisasi transaksi perbankan (`BR-01`) sebagai [State machine](../../../05-lampiran/glosarium.md#fsm) berbasis [Discriminated union](../../../05-lampiran/glosarium.md#discriminated-union) yang menolak transisi tidak sah pada compile-time maupun runtime.
4. Membaca dan memahami codebase legacy berbasis NgRx Store klasik (`Actions`, `Reducers`, `Effects`, `Feature Selectors`).

---

## Konsep

### 1. Hierarki Client State di Angular 22

Tidak semua state layak masuk ke global store. Di portal **FinCore** (Bank Nusantara Digital), gunakan eskalasi bertahap:
- **Local Component State (`signal` / `computed`):** State UI privat seperti status buka/tutup modal atau filter input tunggal.
- **Signal Service (`@Injectable` + `signal().asReadonly()`):** Default paling ringan untuk berbagi state antar komponen dalam satu fitur (contoh: `BranchFilterService` untuk pilihan cabang aktif).
- **`@ngrx/signals` `signalStore`:** Dipakai ketika state fitur memiliki beberapa transisi terkoordinasi, derived selectors kompleks, serta side-effect asinkron terstruktur (`rxMethod`) seperti workflow otorisasi pemindahbukuan.

### 2. SignalStore 22 & State Machine (`BR-01`)

Pada `BR-01` (Pemisahan Tugas Maker vs Checker), sebuah transaksi tidak boleh berpindah ke status disetujui apabila `checkerId === makerId`, atau jika transaksi belum berada pada status `pending-approval`. Memakai [Discriminated union](../../../05-lampiran/glosarium.md#discriminated-union) menjaga tipe tetap ketat:

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> draft: buatDraft
    draft --> pending_approval: ajukanOtorisasi
    pending_approval --> approved: setujuiChecker
    pending_approval --> rejected: tolakChecker
```

Dengan `withComputed`, turunan seperti `canApprove` atau `totalPendingIdr` dihitung otomatis tanpa menyimpan data duplikat di state.

### Legacy Bridge Note

Di aplikasi Angular enterprise lama, Anda akan menjumpai `@ngrx/store` + `@ngrx/effects` klasik dengan 4 berkas terpisah (`actions.ts`, `reducer.ts`, `selectors.ts`, `effects.ts`). Saat merawat atau memigrasikannya ke Angular 22, petakan setiap `Action` menjadi method di `withMethods`, setiap `Reducer` menjadi `patchState`, `Selectors` menjadi `withComputed`, dan `Effects` menjadi `rxMethod` yang aman secara otomatis terhadap lifecycle store.

---

## Contoh implementasi

1. **Signal Service ringan** (`kode/src/app/core/branch-filter.service.ts`): Menyimpan kode cabang aktif (`'JKT-01' | 'SBY-02' | 'BDG-03' | 'ALL'`) dengan eksposur `.asReadonly()`.
2. **TransferWorkflowStore** (`kode/src/app/store/transfer-workflow.store.ts`): `signalStore` dengan `withState`, `withComputed` (`isActionable`, `activeAmountIdr`), dan `withMethods` termasuk `rxMethod` untuk pengajuan & persetujuan checker yang menegakkan `BR-01`.
3. **Verifikasi unit test Vitest 5** (`kode/src/app/app.component.spec.ts`): Menguji perubahan filter cabang, penolakan otomatis saat `checkerId === makerId`, dan transisi `draft -> pending-approval -> approved`.

---

## Di dunia nyata

Kesalahan paling mahal di portal perbankan bukan crash UI, melainkan **impossible state** — misalnya tombol "Setujui Transfer" tetap aktif pada transaksi yang sudah ditolak atau sedang diproses sehingga memicu double-posting ke core banking. Memodelkan status sebagai [Discriminated union](../../../05-lampiran/glosarium.md#discriminated-union) di dalam `SignalStore` membuat bug semacam ini terdeteksi TypeScript 6.0 sebelum kode sempat dijalankan.

---

## Latihan

1. **Latihan 1 (`solusi/latihan-1/`):** Bangun helper Signal Service filter cabang (`BranchFilterStoreLogic`) dengan immutable update dan reset ke default `'ALL'`.
2. **Latihan 2 (`solusi/latihan-2/`):** Implementasikan fungsi transisi FSM murni (`transitionTransferWorkflow`) untuk `BR-01` yang mengembalikan error terstruktur jika `checkerId === makerId` atau transisi ilegal.
3. **Latihan 3 (`solusi/latihan-3/`):** Hitung derived state portofolio antrean (`computeQueueSummary`) dengan nominal Rupiah integer (`BR-02`).
4. **Latihan 4 (`solusi/latihan-4/`):** Simulasikan controller workflow transaksi (`createWorkflowController`) yang mendukung pengajuan, persetujuan, penolakan, dan audit trail.

---

## Bacaan lanjutan

- [NgRx SignalStore Docs](https://ngrx.io/guide/signals/signal-store)
- [Angular Docs: Signals](https://angular.dev/guide/signals)

---

## Checkpoint capstone

- [ ] State portal FinCore memakai `@ngrx/signals` `SignalStore` dengan state machine otorisasi (`BR-01`) dan derived state pada [Capstone FinCore Portal Milestone M2](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 07: Asynchronous UI](../../bagian-1-fondasi-framework/07-asynchronous-ui-dan-concurrent-patterns/README.md) · [Bagian II: State, Data & UI](../README.md) · [Modul 09: Integrasi API & ACL →](../09-integrasi-api-caching-dan-anti-corruption-layer/README.md) · [Silabus](../../../SILABUS.md)
