<!-- File: README.md -->
# Solusi Latihan 4 · Komponen `SessionGate` dengan Retry `401` & Fallback Login

Komponen React yang otomatis menjalankan refresh token pada `401` dan menampilkan ajakan login ulang bila refresh gagal.

Mengapa pola ini dipakai: pengguna tidak langsung terlempar ke halaman login saat token akses kedaluwarsa di tengah sesi aktif, namun tetap diarahkan aman ketika refresh token ikut habis.

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
