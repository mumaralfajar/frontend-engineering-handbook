# Kode Lab Modul 23: CI/CD, Supply Chain Security & Feature Flags

Lab ini mendemonstrasikan evaluator feature flag deterministik berpola OpenFeature (implementasi zero-dependency) di `proxy.ts` + Server Component, generator inventaris SBOM, dan pemindai kebocoran secret di `.next/static`.

## Prasyarat & Dependensi Ter-pin

- Node.js `>= 26` dan pnpm `>= 10`
- `next@16.5.1`, `react@19.3.1`, `typescript@7.0.2`, `vitest@5.1.2`

## Menjalankan Pengujian

```powershell
.\uji.ps1
```

Output yang diharapkan: `SEMUA LULUS (7/7 pemeriksaan Modul 23 Next.js).`
