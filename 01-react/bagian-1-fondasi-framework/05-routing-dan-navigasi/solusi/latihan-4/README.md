# Solusi Latihan 4 · Route-Based Lazy Loading & `ErrorBoundary` (`lazy-detail-router.tsx`)

## Mengapa pendekatannya seperti ini?

1. **Memecah bundle per rute dengan `lazy`:** Fungsi `lazy` mengunduh kode `lazy-detail-screen.tsx` beserta `loader`-nya secara paralel tepat saat pengguna menuju `/services/:serviceId`.
2. **Penanganan HTTP 404 terisolasi:** Melempar `new Response(..., { status: 404 })` di dalam `loader` otomatis ditangkap `errorElement` (`isRouteErrorResponse`) tanpa merobohkan seluruh aplikasi.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
