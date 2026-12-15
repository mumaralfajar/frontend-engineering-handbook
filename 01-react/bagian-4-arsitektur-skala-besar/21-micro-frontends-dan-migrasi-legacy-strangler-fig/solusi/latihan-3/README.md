<!-- File: README.md -->
# Solusi Latihan 3 · `RemoteFallbackShell` Tahan Kegagalan Remote

Latihan ini membungkus modul remote asinkron dalam `ErrorBoundary` dan `Suspense` agar kegagalan jaringan pada satu remote tidak menjatuhkan host shell.

## Kenapa solusi ini dibuat seperti ini

1. **Ketahanan parsial:** Dalam arsitektur Micro-Frontends, tim pemilik host harus menganggap setiap remote eksternal berpotensi lambat atau down.

## Cara menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
