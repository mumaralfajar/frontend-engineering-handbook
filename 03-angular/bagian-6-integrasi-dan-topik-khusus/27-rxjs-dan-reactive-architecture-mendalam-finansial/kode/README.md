# Kode Modul 27 · RxJS & Reactive Architecture Finansial

Contoh Angular 22 (Signals/Zoneless) untuk stream kurs valas `FxTickerService` dengan `scan`, `withLatestFrom`, `shareReplay({ bufferSize: 1, refCount: true })`, serta interop `toSignal` + `computed`.

## Perintah verifikasi

```powershell
pnpm install
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File ./uji.ps1
```
