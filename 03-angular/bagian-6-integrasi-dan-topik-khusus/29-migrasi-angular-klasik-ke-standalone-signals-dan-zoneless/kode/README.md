# Kode Modul 29 · Migrasi Angular Klasik → Standalone, Signals & Zoneless

Contoh Angular 22 (Signals/Zoneless) untuk audit kesiapan migrasi (`MigrationReadinessService`) serta komponen hasil migrasi menggunakan `standalone: true`, `input.required()`, `computed()`, `@if`, dan `provideZonelessChangeDetection()`.

## Perintah verifikasi

```powershell
pnpm install
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File ./uji.ps1
```
