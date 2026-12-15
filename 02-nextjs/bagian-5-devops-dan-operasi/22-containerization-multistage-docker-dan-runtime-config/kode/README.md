# Kode Lab Modul 22: Containerization, Multi-Stage Docker & Runtime Config

Lab ini mendemonstrasikan konfigurasi `output: "standalone"`, multi-stage `Dockerfile` non-root, pemisahan konfigurasi runtime server dari `NEXT_PUBLIC_*`, serta adapter cache bersama untuk replika horizontal.

## Prasyarat & Dependensi Ter-pin

- Node.js `>= 26` dan pnpm `>= 10`
- `next@16.5.1`, `react@19.3.1`, `typescript@7.0.2`, `vitest@5.1.2`

## Menjalankan Pengujian

```powershell
.\uji.ps1
```

Output yang diharapkan: `SEMUA LULUS (7/7 pemeriksaan Modul 22 Next.js).`
