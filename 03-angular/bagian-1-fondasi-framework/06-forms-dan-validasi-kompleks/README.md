# Modul 06 · Forms & Validasi Kompleks

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian I:** Fondasi Framework  
**Level:** Menengah  
**Estimasi:** ±5 jam  
**Prasyarat:** Memahami Signals, `inject()`, dan komponen Standalone (Modul 01–05).

> **Ringkasan singkat:** Menguasai **Signal Forms** stabil di Angular 22 (`form()`, `[formField]`, `required()`, `min()`, `max()`), **Typed Reactive Forms** (`FormGroup`, `FormArray`, `NonNullableFormBuilder`), cross-field dan async validator, serta [ControlValueAccessor (CVA)](../../../05-lampiran/glosarium.md#control-value-accessor) untuk input nominal Rupiah integer tanpa floating-point (`BR-02`).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membangun formulir transaksi perbankan berbasis Signals menggunakan `@angular/forms/signals` (`form()`, `FormField`, `[formField]`, dan skema validasi reaktif).
2. Mengelola formulir bertingkat dengan **Typed Reactive Forms** (`NonNullableFormBuilder`, `FormArray` dinamis), cross-field validator (`sourceAccount !== targetAccount`), dan async validator.
3. Mengimplementasikan [ControlValueAccessor (CVA)](../../../05-lampiran/glosarium.md#control-value-accessor) kustom (`RupiahInputComponent`) agar tampilan ribuan `id-ID` tetap rapi sementara nilai model tetap integer Rupiah (`BR-02`).
4. Memigrasikan untyped Reactive Forms dan Template-Driven `ngModel` klasik ke Signal Forms / Typed Reactive Forms.

---

## Konsep

### 1. Signal Forms (`@angular/forms/signals`) di Angular 22

Angular 22 menstabilkan **Signal Forms** di `@angular/forms/signals`:
- Model form disimpan dalam `signal({ ... })`, lalu dibungkus dengan `form(modelSignal, (schema) => { ... })`.
- Aturan validasi (`required()`, `min()`, `max()`, `pattern()`) dideklarasikan langsung pada jalur field dan otomatis mengikat atribut HTML lewat `[formField]`.

```mermaid
flowchart LR
    A["transferModel signal"] --> B["form(model, schema): required & min/max"]
    B --> C["[formField] di Template"]
    D["Typed Reactive Form + RupiahCvaComponent"] --> E["Cross-Field: source !== target"]
    D --> F["Async Validator: Cek CIF"]
```

### 2. Typed Reactive Forms, Cross-Field & `ControlValueAccessor` (`BR-02`)

Pada portal enterprise, banyak form kompleks memakai `NonNullableFormBuilder`, `FormArray` (daftar penerima multi-transfer), dan cross-field validator:
- **`BR-02` Presisi Rupiah:** `RupiahCvaComponent` mengimplementasikan `ControlValueAccessor` (`writeValue`, `registerOnChange`, `registerOnTouched`, `setDisabledState`), mem-parse input pengguna menjadi bilangan bulat (`Math.trunc` / digit only) sehingga tidak pernah terjadi galat floating-point `0.1 + 0.2`.

### Legacy Bridge Note

Di aplikasi Angular lama, Anda akan menemui `UntypedFormGroup` (`this.fb.group({ amount: [0] })`) yang bertipe `any` serta `[(ngModel)]` dari `FormsModule` tanpa dukungan skema ketat. Selalu gunakan `NonNullableFormBuilder` atau Signal Forms `@angular/forms/signals` pada fitur baru.

---

## Praktik

Kode lab lengkap tersedia di [`kode/`](kode/README.md):

- [`kode/src/app/rupiah-cva.component.ts`](kode/src/app/rupiah-cva.component.ts) — `ControlValueAccessor` input nominal Rupiah integer (`BR-02`).
- [`kode/src/app/app.component.ts`](kode/src/app/app.component.ts) — kombinasi Signal Forms (`@angular/forms/signals`) dan Typed Reactive Form (cross-field validator + async validator + `FormArray`).
- [`kode/src/app/app.component.spec.ts`](kode/src/app/app.component.spec.ts) — pengujian Vitest 5 via `TestBed`.

```powershell
cd 03-angular/bagian-1-fondasi-framework/06-forms-dan-validasi-kompleks/kode
.\uji.ps1
```

Hasil yang diharapkan: `ng build`, `tsc --noEmit`, `ng test --no-watch --no-progress`, dan `solusi/latihan-1..4` lulus (`7/7`).

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Simpan nominal uang sebagai integer Rupiah di model form (`BR-02`), nonaktifkan tombol submit saat status form `INVALID` atau `PENDING` (async validator sedang berjalan), dan tampilkan pesan error inline yang terhubung `aria-describedby`.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menggunakan `parseFloat()` atau menyimpan nominal transaksi sebagai string berformat titik (`"1.500.000"`) di payload API berisiko menimbulkan kesalahan kalkulasi saldo. Gunakan `RupiahCvaComponent` yang hanya memancarkan integer `number`.

---

## Latihan

Seluruh latihan berada di folder [`kode/`](kode/README.md) dan kunci jawabannya di [`solusi/`](solusi/).

1. **Latihan 1 — Parser Nominal Rupiah Integer `BR-02` (`solusi/latihan-1/`):**
   Implementasikan `parseRupiahInteger(raw)` dan `formatRupiahDisplay(amount)` tanpa floating-point.
2. **Latihan 2 — Cross-Field Validator Rekening Sumber vs Tujuan (`solusi/latihan-2/`):**
   Buat fungsi validator yang menolak transaksi bila rekening sumber dan tujuan sama persis.
3. **Latihan 3 — Validasi Batas Skema Signal Form (`solusi/latihan-3/`):**
   Tulis `validateTransferBounds(amount, minIdr, maxIdr)` untuk batas minimum dan maksimum transfer.
4. **Latihan 4 — Async Validator Keberadaan CIF (`solusi/latihan-4/`):**
   Buat `checkCifExistsAsync(cif, lookupFn)` yang mengembalikan `null` jika valid atau objek error `{ cifNotFound: true }`.

---

## Di dunia nyata

Formulir pemindahbukuan teller di `fincore.test` memanfaatkan cross-field validator agar teller tidak bisa mentransfer ke rekening yang sama, async validator untuk memverifikasi CIF penerima secara real-time, serta CVA Rupiah untuk menjaga presisi nominal miliaran Rupiah.

---

## Ringkasan

- Signal Forms (`@angular/forms/signals`) menawarkan validasi deklaratif berbasis Signals dengan `[formField]`.
- Typed Reactive Forms + `ControlValueAccessor` tetap menjadi fondasi kuat untuk form multi-baris (`FormArray`) dan input finansial kustom (`BR-02`).

---

## Referensi resmi

- [Angular Docs: Signal Forms](https://angular.dev/guide/forms/signals/overview)
- [Angular Docs: Typed Reactive Forms](https://angular.dev/guide/forms/typed-forms)

---

## Checkpoint capstone

- [ ] Form transaksi FinCore memakai Signal Forms + Typed Reactive Forms dengan input nominal Rupiah CVA (`BR-02`) pada [Capstone FinCore Portal Milestone M1](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 05: Routing & Navigasi](../05-routing-dan-navigasi/README.md) · [Modul 07: Asynchronous UI & Concurrent Patterns →](../07-asynchronous-ui-dan-concurrent-patterns/README.md) · [Silabus](../../../SILABUS.md)
