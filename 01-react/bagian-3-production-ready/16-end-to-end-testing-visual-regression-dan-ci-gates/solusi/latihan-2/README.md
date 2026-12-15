<!-- File: README.md -->
# Solusi Latihan 2 · Pembangun `storageState` Playwright

Menghasilkan struktur JSON `storageState` Playwright (`cookies` & `origins`) untuk autentikasi ulang cepat antar-skenario E2E.

Mengapa pola ini dipakai: mengulang login UI pada setiap file spec memperlambat CI berkali-kali lipat, sementara `storageState` menyuntikkan sesi terautentikasi sekali jalan tanpa menaruh rahasia di URL.

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
