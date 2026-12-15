<!-- File: README.md -->
# Solusi Latihan 2 · Strangler Fig Route & Canary Tenant

Latihan ini mengarahkan traffic per prefix URL dan tenant canary (`BR-01`) ke aplikasi React modern secara bertahap sambil mempertahankan rute lain di aplikasi legacy.

## Kenapa solusi ini dibuat seperti ini

1. **Rollback instan:** Bila terjadi regresi di produksi, cukup cabut prefix atau tenant dari daftar canary tanpa perlu rollback kode besar-besaran.

## Cara menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
