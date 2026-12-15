# Solusi Latihan 3 · Data `loader` & `action` React Router v8 (`booking-loader-action.tsx`)

## Mengapa pendekatannya seperti ini?

1. **Revalidasi otomatis sesudah mutasi:** Saat `<Form method="post">` dikirim, React Router menjalankan fungsi `action`, lalu otomatis memanggil ulang `loader` aktif sehingga UI menampilkan status `'checked-in'` terbaru tanpa perlu memanggil `setState` atau refetch manual.
2. **Isolasi state test lewat factory `createQueueRoutes()`:** Setiap pengujian memperoleh closure `currentStatus` segar tanpa saling mengotori antar test.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
