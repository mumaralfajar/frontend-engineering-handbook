# Kode Lab Modul 30: Migrasi Pages Router → App Router & Multi-Zone Scaling

Lab ini mendemonstrasikan audit konflik rute `pages/` vs `app/`, pemetaan `getServerSideProps`/`getStaticProps` ke App Router, kalkulasi CDN cache hit ratio, dan sinkronisasi cookie sesi lintas zona.

## Prasyarat & Dependensi Ter-pin

- Node.js `>= 26` dan pnpm `>= 10`
- `next@16.5.1`, `react@19.3.1`, `typescript@7.0.2`, `vitest@5.1.2`

## Menjalankan Pengujian

```powershell
.\uji.ps1
```

Output yang diharapkan: `SEMUA LULUS (7/7 pemeriksaan Modul 30 Next.js).`
