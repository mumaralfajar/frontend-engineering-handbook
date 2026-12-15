# Solusi Latihan 4 · Migrasi HOC ke Custom Hook Isolasi Tenant (`use-tenant-booking-filter.ts`)

## Mengapa pendekatannya seperti ini?

1. **Menggantikan Higher-Order Component (HOC):** HOC rentan menimpa nama prop atau membungkus hierarki DevTools terlalu dalam; Custom Hook langsung mengekspos nilai dan setter yang dibutuhkan secara eksplisit dan aman terhadap inferensi TypeScript 7.
2. **Isolasi konteks tenant (`BR-01`):** Saat `tenantSlug` berpindah, pola state reset selama render (`if (prevTenant !== tenantSlug)`) langsung mengosongkan `query` tanpa memicu render tertinggal oleh `useEffect`.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
