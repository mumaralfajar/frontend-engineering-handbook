# Solusi Latihan 1 · Kemurnian Fungsi Render & `<StrictMode>` (`pure-queue-counter.tsx`)

## Mengapa pendekatannya seperti ini?

1. **Bebas mutasi variabel luar saat render:** Di mode development, `<StrictMode>` memanggil fungsi komponen dua kali berturut-turut untuk mendeteksi fungsi render yang tidak murni. Bila komponen menginkremen `let total = 0` di luar fungsi komponen, setiap render ulang akan melipatgandakan nomor urut atau jumlah antrean.
2. **Komputasi lokal dari props:** Menggunakan `items.filter(...).length` dan indeks lokal `idx + 1` di dalam tubuh render menjamin pemanggilan fungsi komponen berapa kali pun terhadap input sama selalu mengembalikan JSX identik.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
