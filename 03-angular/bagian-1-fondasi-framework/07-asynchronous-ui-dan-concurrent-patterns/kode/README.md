# Kode Lab Modul 07: Asynchronous UI & Concurrent Patterns

Lab ini mendemonstrasikan `switchMap` (anti-race-condition pencarian CIF), `exhaustMap` (anti-double-submit `BR-03`), `takeUntilDestroyed()`, dan `toSignal()` di Angular 22 + RxJS 7.

## Prasyarat & Dependensi Ter-pin

- Node.js `>= 26` dan pnpm `>= 10`
- `@angular/core@22.3.3`, `rxjs@7.8.2`, `@angular/cli@22.3.1`, `@angular/build@22.3.1`, `typescript@6.0.3`, `vitest@5.1.2`

## Menjalankan Pengujian

```powershell
.\uji.ps1
```

Output yang diharapkan: `SEMUA LULUS (7/7 pemeriksaan Modul 07 Angular).`
