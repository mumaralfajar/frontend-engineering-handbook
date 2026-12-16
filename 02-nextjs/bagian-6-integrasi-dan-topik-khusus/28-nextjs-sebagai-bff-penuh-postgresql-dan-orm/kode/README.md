# Kode Lab Modul 28: Next.js sebagai BFF Penuh dengan PostgreSQL & Drizzle/Prisma

Lab ini mendemonstrasikan singleton pool PostgreSQL (`infra/` profile `nextjs` port `55433`), transaksi checkout atomik dengan validasi stok serta idempotency key QRIS, dan Route Handler `/api/checkout` tervalidasi Zod.

## Prasyarat & Dependensi Ter-pin

- Node.js `>= 26` dan pnpm `>= 10`
- `next@16.5.1`, `react@19.3.1`, `zod@4.6.7`, `typescript@7.0.2`, `vitest@5.1.2`

## Menjalankan Pengujian

```powershell
.\uji.ps1
```

Output yang diharapkan: `SEMUA LULUS (7/7 pemeriksaan Modul 28 Next.js).`
