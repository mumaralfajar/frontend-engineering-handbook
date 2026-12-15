# Solusi Latihan 3 · Perencana Incremental Hydration (`hydration-planner.ts`)

## Mengapa pendekatannya seperti ini?

1. **Zero JavaScript untuk blok statis (`server-only`):** Komponen deskripsi atau breadcrumb yang tidak memiliki interaksi client tidak perlu di-hydrate sama sekali (seperti React Server Components atau HTML statis Angular SSR).
2. **Menjaga INP lewat prioritas selektif:** Hanya widget interaktif ringan di atas lipatan layar (`aboveTheFold` dengan ukuran `<= 35 KB` gzip) yang di-hydrate seketika (`immediate`), sementara grafik berat ditunda sampai pengguna menyentuhnya (`on-interaction`) dan ulasan di bawah layar dimuat saat masuk viewport (`on-viewport`).

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
