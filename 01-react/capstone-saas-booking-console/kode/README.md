<!-- File: README.md -->
# AntreRapi Console · Milestone M1–M2

Implementasi Milestone M1–M2 (`antrerapi-console-m2`) untuk [Capstone SaaS Booking Console](../README.md) menggunakan Vite 8, React 19.3, React Router v8, React Hook Form 7, Zod 4, TanStack Query v5, Zustand 5, Tailwind CSS 4.3, Radix UI Dialog, MSW 3, dan Vitest 5.

## Prasyarat

- Node.js `>= 26`
- pnpm `>= 10`

## Versi dependency

| Paket | Versi terpasang | Peran |
|---|---|---|
| `react` / `react-dom` | `19.3.1` | Runtime UI |
| `react-router` | `8.5.4` | Routing & URL search params |
| `react-hook-form` / `zod` | `7.93.0` / `4.6.7` | Form multi-step & validasi schema |
| `@tanstack/react-query` | `5.108.7` | Server state caching & optimistic check-in |
| `zustand` | `5.1.0` | Preferensi UI (`useShallow` & `persist`) |
| `tailwindcss` / `@tailwindcss/vite` | `4.3.5` | Design tokens `@theme` & utility CSS |
| `@radix-ui/react-dialog` | `1.3.4` | Dialog konfirmasi aksesibel WCAG 2.2 AA |
| `msw` | `3.0.11` | Mock API deterministik di pengujian |
| `typescript` / `vite` / `vitest` | `7.0.2` / `8.4.2` / `5.1.2` | Tooling, bundler, dan test runner |

## Menjalankan lokal

```powershell
pnpm install --frozen-lockfile
pnpm dev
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
- `pnpm test` lulus 7/7 test pada `test/capstone-m1.test.tsx` dan `test/capstone-m2.test.tsx` tanpa warning `stderr`.
- `pwsh -NoProfile -File .\uji.ps1` menampilkan `SEMUA LULUS (6/6 pemeriksaan Capstone M1-M2).`.
