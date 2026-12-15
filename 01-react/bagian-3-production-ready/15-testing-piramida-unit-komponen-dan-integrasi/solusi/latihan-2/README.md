<!-- File: README.md -->
# Solusi Latihan 2 · Pengujian Custom Hook dengan `renderHook`

Menguji custom hook `useQueuePagination` secara terisolasi menggunakan `renderHook` dan `act`.

Mengapa pola ini dipakai: `renderHook` memvalidasi batas navigasi halaman (`1..totalPages`) dan reset tanpa harus merakit markup tabel lengkap terlebih dahulu.

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
