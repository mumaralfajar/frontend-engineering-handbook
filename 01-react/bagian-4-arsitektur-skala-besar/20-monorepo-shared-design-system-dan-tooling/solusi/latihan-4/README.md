<!-- File: README.md -->
# Solusi Latihan 4 · Kalkulator SemVer Release (`Changesets`)

Latihan ini menentukan jenis bump versi SemVer (`major`, `minor`, `patch`) berdasarkan kumpulan perubahan paket internal sebelum dipublikasikan ke registry.

## Kenapa solusi ini dibuat seperti ini

1. **Prioritas bump tertinggi menang:** Satu perubahan `breaking` harus menaikkan versi `major` meskipun disertai sepuluh perbaikan `patch`.

## Cara menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
