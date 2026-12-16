# Kode Capstone FinCore Portal (Angular 22) · Milestone M1

Implementasi bertahap portal back-office perbankan **FinCore Portal** (`Bank Nusantara Digital`, `fincore.test`) menggunakan **Angular 22.3.3** (Standalone default, `OnPush`, Zoneless), **TypeScript 6.0.3**, **RxJS 7.8.2**, dan **Vitest 5** (`@angular/build:unit-test`).

## Cakupan Milestone

- **M1 (Bagian I):** Shell portal Zoneless dengan lazy routing `loadComponent` (`provideRouter`, `withComponentInputBinding()`, `withViewTransitions()`), pencarian nasabah CIF bebas race condition (`switchMap`, `BR-03`), masking NIK UU PDP (`MaskNikPipe`, `BR-04`), form transfer Signal Forms (`@angular/forms/signals`) + Typed Reactive Forms dengan input nominal Rupiah integer CVA (`BR-02`), proteksi double submit (`exhaustMap` + `Idempotency-Key`, `BR-03`), `CanDeactivateFn` unsaved draft guard, serta DI modern berbasis `inject()` dan `InjectionToken` tanpa `NgModule`.

## Menjalankan Pengujian

```powershell
pnpm install --frozen-lockfile
pnpm run build
pnpm run typecheck
pnpm test
```

Atau jalankan seluruh verifikasi capstone:

```powershell
.\uji.ps1
```
