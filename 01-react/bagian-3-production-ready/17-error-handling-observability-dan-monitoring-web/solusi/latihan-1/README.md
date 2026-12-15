<!-- File: README.md -->
# Solusi Latihan 1 · WidgetFallbackBoundary (`react-error-boundary`)

Latihan ini membungkus widget React dengan `ErrorBoundary` agar kegagalan satu widget tidak menjatuhkan halaman penuh menjadi layar putih.

## Kenapa solusi ini dibuat seperti ini

1. **Isolasi per widget:** Membungkus komponen per panel membatasi dampak crash hanya pada widget bermasalah sehingga widget tetangga tetap interaktif.
2. **Pemulihan via `resetErrorBoundary`:** Tombol retry memanggil callback reset dan `onReset` agar pengguna bisa mencoba ulang tanpa reload browser.

## Cara menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
