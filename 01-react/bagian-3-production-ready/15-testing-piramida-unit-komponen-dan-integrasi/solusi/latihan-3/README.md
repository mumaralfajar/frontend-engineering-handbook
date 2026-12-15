<!-- File: README.md -->
# Solusi Latihan 3 · Integrasi MSW 3 (`server.use` 500 + Retry)

Menguji alur gagal HTTP 500 menggunakan `server.use(..., { once: true })` di MSW 3 lalu memverifikasi pemulihan saat tombol muat ulang diklik.

Mengapa pola ini dipakai: alih-alih mem-mock `globalThis.fetch`, MSW 3 mencegat request jaringan sesungguhnya sehingga header, URL, dan error handling komponen ikut teruji penuh.

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
