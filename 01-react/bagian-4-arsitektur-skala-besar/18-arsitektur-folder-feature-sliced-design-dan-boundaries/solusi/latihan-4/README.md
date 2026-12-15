<!-- File: README.md -->
# Solusi Latihan 4 · Perencanaan Migrasi CRA Flat ke FSD

Latihan ini memetakan berkas aplikasi React warisan berbasis tipe file (`src/components/`, `src/hooks/`, `src/utils/`) ke target slice FSD secara bertahap.

## Kenapa solusi ini dibuat seperti ini

1. **Migrasi inkremental:** Memetakan path lama ke layer `shared`, `entities`, dan `features` memungkinkan tim memindahkan satu fitur per sprint tanpa menghentikan pengembangan produk.

## Cara menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
