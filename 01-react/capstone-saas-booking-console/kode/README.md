<!-- File: README.md -->
# AntreRapi Console · Milestone M1

Implementasi Milestone M1 untuk [Capstone SaaS Booking Console](../README.md) menggunakan `Vite 8`, `React 19.3`, `React Router v8`, `React Hook Form 7`, `Zod 4`, dan `Vitest 5`.

## Prasyarat

- Node.js `>= 26`
- pnpm `>= 10`

## Menjalankan lokal

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
pnpm run build
```

Atau jalankan skrip verifikasi Milestone M1:

```powershell
pwsh -NoProfile -File .\uji.ps1
```

## Hasil yang diharapkan

- `pnpm run typecheck` dan `pnpm run build` selesai dengan exit code 0 dengan chunk lazy route terpisah untuk `/booking-baru` dan `/cari-slot`.
- `pnpm test` lulus 3/3 test pada `test/capstone-m1.test.tsx`.
- `pwsh -NoProfile -File .\uji.ps1` menampilkan `SEMUA LULUS (6/6 pemeriksaan Capstone M1).`.
