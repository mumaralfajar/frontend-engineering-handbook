<!-- File: README.md -->
# Solusi Latihan 1 · Validasi Pipeline `turbo.json`

Latihan ini memastikan konfigurasi `turbo.json` memiliki dependensi topologis `^build` serta daftar `outputs` agar cache lokal maupun remote tidak melewatkan artefak `dist/`.

## Kenapa solusi ini dibuat seperti ini

1. **Urutan topologis:** `^build` menjamin paket kontrak dan UI di-build lebih dulu sebelum aplikasi konsumen dikompilasi.
2. **Cache yang valid:** Tanpa `outputs: ["dist/**"]`, Turborepo gagal memulihkan hasil build dari cache.

## Cara menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
