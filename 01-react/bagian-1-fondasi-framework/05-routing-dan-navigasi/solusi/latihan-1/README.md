# Solusi Latihan 1 · Parser & Serializer `URLSearchParams` (`url-filter.ts`)

## Mengapa pendekatannya seperti ini?

1. **Sanitasi ketat parameter URL:** Parameter query browser dapat dimodifikasi bebas oleh pengguna di address bar (`?status=hack&page=-5`). Memvalidasi enum dan bilangan bulat positif memastikan komponen UI tidak pernah menerima state ilegal.
2. **Menjaga URL ringkas:** `buildFilterQuery` tidak menulis parameter default (`status=all`, `page=1`, `staff=""`) ke URL sehingga tautan yang dibagikan tetap bersih.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
