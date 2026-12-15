<!-- File: README.md -->
# Solusi Latihan 1 · Adapter DTO Legacy ke Domain Model

Latihan ini memisahkan bentuk DTO API (`snake_case`) dari komponen UI melalui fungsi mapper murni dengan masking PII `BR-05`.

## Kenapa solusi ini dibuat seperti ini

1. **Isolasi perubahan kontrak backend:** Bila nama kolom DTO berubah, cukup perbarui satu fungsi adapter tanpa menyentuh puluhan komponen UI.
2. **Privasi bawaan:** Nomor telepon langsung di-mask saat melewati batas Adapter.

## Cara menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
