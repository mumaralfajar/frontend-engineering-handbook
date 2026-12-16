# Modul 15 · Testing Piramida: Unit, Komponen & Integrasi

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian III:** Production-Ready  
**Level:** Menengah–Lanjut  
**Estimasi:** ±5 jam  
**Prasyarat:** Menguasai SignalStore, `HttpTestingController`, dan `ComponentHarness` (Modul 08–10).

> **Ringkasan singkat:** Membangun strategi pengujian [Testing trophy](../../../05-lampiran/glosarium.md#testing-trophy) untuk aplikasi **Angular 22** [Zoneless](../../../05-lampiran/glosarium.md#zoneless) menggunakan [Vitest](../../../05-lampiran/glosarium.md#vitest) 5 sebagai test runner default, `TestBed` tanpa `Zone.js`, pengujian komponen tangguh berbasis perilaku user + [Component harness](../../../05-lampiran/glosarium.md#component-harness), mocking API via `provideHttpClientTesting()`, serta verifikasi `@ngrx/signals` `SignalStore`.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menyeimbangkan porsi unit test domain, integration test `SignalStore` + `HttpTestingController`, dan component test dalam model [Testing trophy](../../../05-lampiran/glosarium.md#testing-trophy).
2. Menjalankan suite [Vitest](../../../05-lampiran/glosarium.md#vitest) 5 pada `TestBed` mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless) memakai `await fixture.whenStable()` alih-alih `fixture.detectChanges()` berulang.
3. Menguji komponen Angular Material 22 / CDK memakai [Component harness](../../../05-lampiran/glosarium.md#component-harness) tanpa ketergantungan pada detail struktur DOM internal.
4. Memverifikasi kontrak request/respons HTTP dengan `provideHttpClientTesting()` dan `HttpTestingController.verify()`.
5. Memigrasi test suite legacy Karma/Jasmine + `fakeAsync`/`tick` berbasis `Zone.js` ke Vitest Zoneless modern.

---

## Konsep

### 1. Testing Trophy di Angular 22 Zoneless

```mermaid
flowchart LR
    A["Static Analysis (TypeScript 6 strictTemplates)"] --> B["Pure Unit Test (Domain BR-01..BR-05)"]
    B --> C["Integration Test (SignalStore + HttpTestingController + ComponentHarness)"]
    C --> D["E2E Playwright (Alur Kritis)"]
```

Di Angular 22, builder `@angular/build:unit-test` menjalankan Vitest 5 secara native sehingga `vi.useFakeTimers()`, `vi.spyOn()`, dan parallel worker berjalan jauh lebih cepat dibandingkan Karma.

### 2. Zoneless `TestBed` vs Karma/Jasmine Legacy

- **Zoneless:** `await fixture.whenStable()` menunggu seluruh efek Signal dan binding `OnPush` selesai secara deterministik.
- **ComponentHarness:** Membungkus locator Material/CDK sehingga perubahan kelas CSS tidak memecahkan puluhan test.

### Legacy Bridge Note

Di project Angular v14–v18 lama, test sering ditulis di Karma + Jasmine menggunakan `waitForAsync`, `fakeAsync(() => { tick(300); })`, dan `fixture.detectChanges()` manual di setiap baris. Saat bermigrasi ke Angular 22 + Vitest 5, ganti `fakeAsync`/`tick` dengan `vi.useFakeTimers()` + `vi.advanceTimersByTime(300)`, dan aktifkan `provideZonelessChangeDetection()` di `TestBed`.

---

## Contoh implementasi

1. **TransferApprovalStore** (`kode/src/app/transfer-approval.store.ts`): `SignalStore` antrean otorisasi yang memuat data via `HttpClient` dan menegakkan `BR-01`.
2. **TransferApprovalComponent & Harness** (`kode/src/app/transfer-approval.component.ts`, `kode/src/app/transfer-approval.harness.ts`): Komponen Material M3 yang diuji lewat `TestbedHarnessEnvironment`.
3. **Suite Piramida 3 Lapis** (`kode/src/app/app.component.spec.ts`): Menggabungkan unit test store `BR-01`, integrasi `HttpTestingController`, dan component test `ComponentHarness`.

---

## Di dunia nyata

Test suite yang rapuh karena memanggil metode private komponen atau meng-query `.mdc-button__label` membuat tim takut melakukan refactoring menjelang rilis. Menguji lewat perilaku publik (`ComponentHarness` + `HttpTestingController`) memberi kepercayaan diri penuh saat meng-upgrade Angular atau mengubah tampilan portal FinCore.

---

## Latihan

1. **Latihan 1 (`solusi/latihan-1/`):** Tulis unit test domain murni validasi nominal Rupiah integer & biaya admin (`calculateTransferTotalIdr`, `BR-02`).
2. **Latihan 2 (`solusi/latihan-2/`):** Bangun helper pengujian transisi state store deterministik (`assertValidApprovalFlow`).
3. **Latihan 3 (`solusi/latihan-3/`):** Buat verifier kontrak payload HTTP mock (`verifyTransferHttpPayload`).
4. **Latihan 4 (`solusi/latihan-4/`):** Implementasikan penganalisis rasio piramida test & flakiness gate (`evaluateTestingPyramidHealth`).

---

## Bacaan lanjutan

- [Angular Docs: Testing Overview](https://angular.dev/guide/testing)
- [Vitest Documentation](https://vitest.dev/guide/)

---

## Checkpoint capstone

- [ ] Seluruh unit/integration test FinCore lulus di Vitest 5 mode Zoneless dan memakai `ComponentHarness` pada [Capstone FinCore Portal Milestone M3](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 14: Otorisasi, XSS/CSRF & UU PDP](../14-otorisasi-xss-csrf-hardening-dan-uu-pdp/README.md) · [Bagian III: Production-Ready](../README.md) · [Modul 16: End-to-End Testing & CI Gates →](../16-end-to-end-testing-visual-regression-dan-ci-gates/README.md) · [Silabus](../../../SILABUS.md)
