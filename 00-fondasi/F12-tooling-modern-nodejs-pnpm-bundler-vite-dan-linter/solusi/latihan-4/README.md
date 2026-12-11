# Solusi Latihan 4 · Konfigurasi & Auditor Biome 2 (`biome.json`)

## Mengapa solusi ini dirancang demikian

Menggunakan linter dan formatter terpisah seperti ESLint + Prettier di banyak kasus memerlukan plugin penghubung agar aturan gaya tidak bertabrakan. Biome 2 menyatukan keduanya dalam satu binary Rust berkecepatan tinggi dengan konfigurasi `biome.json` terpadu (`files.includes`, `formatter`, dan `linter.rules.preset`), sementara fungsi `auditBiomeConfig` memverifikasi aturan wajib proyek sebelum CI berjalan.

## Cara menguji

```powershell
pnpm install
pnpm run typecheck
pnpm run lint
pnpm test
```
