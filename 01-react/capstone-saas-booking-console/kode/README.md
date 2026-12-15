<!-- File: README.md -->
# AntreRapi Console · Milestone M1–M2

Implementasi Milestone M1–M2 (`antrerapi-console-m2`) untuk [Capstone SaaS Booking Console](../README.md) menggunakan `Vite 8`, `React 19.3`, `React Router v8`, `React Hook Form 7`, `Zod 4`, `TanStack Query v5`, `Zustand 5`, `Radix UI Dialog`, dan `Vitest 5`.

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

Atau jalankan skrip verifikasi Milestone M1–M2:

```powershell
pwsh -NoProfile -File .\uji.ps1
```

## Hasil yang diharapkan

- `pnpm run typecheck` dan `pnpm run build` selesai dengan exit code 0 dengan chunk lazy route terpisah untuk `/booking-baru`, `/cari-slot`, dan `/jadwal-live`.
- `pnpm test` lulus test pada `test/capstone-m1.test.tsx` dan `test/capstone-m2.test.tsx`.
- `pwsh -NoProfile -File .\uji.ps1` menampilkan `SEMUA LULUS (6/6 pemeriksaan Capstone M1-M2).`.
