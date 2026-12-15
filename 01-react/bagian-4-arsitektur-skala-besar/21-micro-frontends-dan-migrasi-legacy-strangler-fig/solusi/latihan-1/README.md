<!-- File: README.md -->
# Solusi Latihan 1 · Validasi Singleton React MF 2.0

Latihan ini memastikan seluruh remote Module Federation 2.0 berbagi major version React yang sama agar tidak terjadi duplikasi runtime Hooks di browser.

## Kenapa solusi ini dibuat seperti ini

1. **Pencegahan Invalid Hook Call:** Dua salinan React berbeda major version membuat `useContext` dan `useState` gagal di runtime.

## Cara menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
