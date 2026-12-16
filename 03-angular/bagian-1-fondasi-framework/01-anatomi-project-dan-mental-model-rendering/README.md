# Modul 01 · Anatomi Project & Mental Model Rendering

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian I:** Fondasi Framework  
**Level:** Dasar  
**Estimasi:** ±4 jam  
**Prasyarat:** Menguasai TypeScript strict (Modul F01–F06) serta arsitektur web dasar.

> **Ringkasan singkat:** Memahami struktur project **Angular 22** modern (`angular.json`, `TypeScript 6.0`, `main.ts`, `app.config.ts`), arsitektur [Standalone Component](../../../05-lampiran/glosarium.md#standalone-component) sebagai default tanpa `NgModule`, template compiler [AOT](../../../05-lampiran/glosarium.md#aot), serta mental model [Signals](../../../05-lampiran/glosarium.md#signal) + [Zoneless](../../../05-lampiran/glosarium.md#zoneless) [Change detection](../../../05-lampiran/glosarium.md#change-detection).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menjelaskan peran setiap berkas inti project Angular 22 (`angular.json`, `tsconfig.json`, `src/main.ts`, `src/app/app.config.ts`).
2. Membangun [Standalone Component](../../../05-lampiran/glosarium.md#standalone-component) dengan template inline/eksternal yang dikompilasi oleh [AOT](../../../05-lampiran/glosarium.md#aot) pada saat build.
3. Memahami bagaimana [Signals](../../../05-lampiran/glosarium.md#signal) dan mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless) (`provideZonelessChangeDetection()`) menghilangkan ketergantungan pada `Zone.js` serta menjaga performa portal perbankan.
4. Membandingkan struktur Angular 22 modern dengan codebase legacy berbasis `NgModule` (`AppModule`).

---

## Konsep

### 1. Anatomi Project Angular 22 & AOT Compiler

Di Angular 22, aplikasi langsung di-bootstrap dari komponen akar Standalone melalui `bootstrapApplication(AppComponent, appConfig)` di `src/main.ts`:
- **`angular.json`:** Mengatur builder `@angular/build:application` untuk build produksi serta `@angular/build:unit-test` (Vitest 5) untuk pengujian.
- **`tsconfig.json`:** Menggunakan **TypeScript 6.0** dengan `strict: true` dan `angularCompilerOptions.strictTemplates: true` sehingga kesalahan tipe di template HTML langsung tertangkap saat `ng build` / `tsc --noEmit`.
- **`src/app/app.config.ts`:** Menyimpan `ApplicationConfig` berisi daftar provider global seperti `provideZonelessChangeDetection()` dan `provideRouter(...)`.

```mermaid
flowchart LR
    A["src/main.ts: bootstrapApplication"] --> B["app.config.ts: provideZonelessChangeDetection"]
    B --> C["AppComponent (Standalone + OnPush)"]
    C --> D["AOT Compiler + strictTemplates"]
    D --> E["Signal Read -> Fine-Grained DOM Update"]
```

### 2. Mental Model Signals + OnPush + Zoneless

Pada Angular klasik, pustaka `Zone.js` mem-patch seluruh API asinkron browser (`setTimeout`, `Promise`, event DOM) lalu memeriksa pohon komponen dari atas ke bawah setiap kali ada event. Di Angular 22:
- **Zoneless** menjadi standar: tidak ada monkey-patching global `Zone.js`, ukuran bundel awal lebih kecil, dan stack trace jauh lebih bersih.
- **Signals (`signal()`, `computed()`)** memberi tahu Angular secara presisi view mana yang membaca nilai tertentu sehingga update DOM berjalan terlokalisasi.

### Legacy Bridge Note

Pada codebase Angular v14–v18 di banyak bank atau BUMN, Anda masih akan menjumpai `src/app/app.module.ts` (`@NgModule({ declarations: [...], imports: [BrowserModule], bootstrap: [AppComponent] })`) dan `zone.js` di `polyfills`. Anda dapat bermigrasi bertahap dengan mengubah satu per satu komponen menjadi standalone tanpa harus menulis ulang seluruh aplikasi sekaligus.

---

## Praktik

Kode lab lengkap tersedia di [`kode/`](kode/README.md):

- [`kode/src/main.ts`](kode/src/main.ts) — entrypoint `bootstrapApplication(AppComponent, appConfig)`.
- [`kode/src/app/app.config.ts`](kode/src/app/app.config.ts) — konfigurasi `provideZonelessChangeDetection()`.
- [`kode/src/app/app.component.ts`](kode/src/app/app.component.ts) — komponen portal FinCore (`fincore.test`) dengan `signal()` dan `computed()`.
- [`kode/src/app/app.component.spec.ts`](kode/src/app/app.component.spec.ts) — pengujian Vitest 5 via `TestBed`.

```powershell
cd 03-angular/bagian-1-fondasi-framework/01-anatomi-project-dan-mental-model-rendering/kode
.\uji.ps1
```

Hasil yang diharapkan: `ng build`, `tsc --noEmit`, `ng test --no-watch --no-progress`, dan `solusi/latihan-1..4` seluruhnya lulus (`7/7`).

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Aktifkan `strict: true` dan `strictTemplates: true` sejak hari pertama, serta gunakan `ChangeDetectionStrategy.OnPush` bersama `provideZonelessChangeDetection()` agar aplikasi FinCore tetap responsif saat menampilkan ratusan baris transaksi.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Mengubah properti objek biasa (`this.saldo = 500000`) di mode Zoneless tanpa memakai `signal()` tidak akan memicu pembaruan tampilan DOM. Selalu bungkus state UI reaktif dengan `signal()`.

---

## Latihan

Seluruh latihan berada di folder [`kode/`](kode/README.md) dan kunci jawabannya di [`solusi/`](solusi/).

1. **Latihan 1 — Validator Konfigurasi AOT (`solusi/latihan-1/`):**
   Buat fungsi `auditTsConfigStrictness(config)` yang memastikan `strict: true` dan `strictTemplates: true` aktif.
2. **Latihan 2 — Model State Portal Berbasis Signal (`solusi/latihan-2/`):**
   Implementasikan `createBranchCounter()` memakai `signal()` dan `computed()` untuk menghitung total transaksi aktif cabang.
3. **Latihan 3 — Detektor Legacy `NgModule` vs Standalone (`solusi/latihan-3/`):**
   Tulis utilitas `classifyComponentSource(source)` yang mendeteksi apakah komponen sudah memakai pola Standalone atau masih bergantung pada `NgModule`.
4. **Latihan 4 — Pemeriksa Anggaran Bundle Awal (`solusi/latihan-4/`):**
   Buat `checkInitialBudgetKb(actualKb, maxKb)` untuk memastikan ukuran bundle awal tanpa `Zone.js` tetap berada di bawah ambang batas.

---

## Di dunia nyata

Portal perbankan seperti FinCore (`Bank Nusantara Digital`) menjalankan ratusan layar operasional. Menghapus `Zone.js` dan menegakkan `strictTemplates` di CI mencegah bug template lolos ke produksi sekaligus mempercepat waktu muat di komputer cabang.

---

## Ringkasan

- Angular 22 menggunakan Standalone Components secara default dan `bootstrapApplication` tanpa `NgModule`.
- `strictTemplates: true` dan compiler AOT menangkap kesalahan binding template pada waktu build.
- Signals + Zoneless memberikan change detection terlokalisasi tanpa overhead `Zone.js`.

---

## Referensi resmi

- [Angular Docs: Essentials & Standalone](https://angular.dev/essentials)
- [Angular Docs: Zoneless](https://angular.dev/guide/zoneless)

---

## Checkpoint capstone

- [ ] Aplikasi Angular 22 (`TypeScript 6.0`, Standalone default, `OnPush`, Zoneless) dengan struktur portal FinCore siap pada [Capstone FinCore Portal Milestone M1](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [Bagian I: Fondasi Framework](../README.md) · [Modul 02: Komponen, Komposisi & Control Flow →](../02-komponen-komposisi-dan-control-flow/README.md) · [Silabus](../../../SILABUS.md)
