<!-- File: README.md -->
# Solusi Latihan 3 · Design Tokens CSS & Varian `cva`

Latihan ini menghasilkan blok `:root` CSS Custom Properties dari peta token semantik AntreRapi sekaligus memilih class tombol lewat `cva`.

## Kenapa solusi ini dibuat seperti ini

1. **Konsistensi visual lintas app:** Token warna dan radius didefinisikan di satu paket `@antrerapi/ui` sehingga tidak terjadi penyimpangan warna antar aplikasi.

## Cara menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
