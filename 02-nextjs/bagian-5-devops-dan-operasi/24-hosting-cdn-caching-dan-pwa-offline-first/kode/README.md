# Kode Lab Modul 24: Hosting, CDN Caching & PWA Offline-First

Lab ini mendemonstrasikan konfigurasi header `Cache-Control` CDN, endpoint katalog publik `s-maxage` + `stale-while-revalidate`, `src/app/manifest.ts`, halaman `/offline`, registrasi Service Worker di `layout.tsx`, dan `public/sw.js` berpola Serwist dengan pengecualian rute autentikasi.

## Prasyarat & Dependensi Ter-pin

- Node.js `>= 26` dan pnpm `>= 10`
- `next@16.5.1`, `react@19.3.1`, `typescript@7.0.2`, `vitest@5.1.2`

## Menjalankan Pengujian

```powershell
.\uji.ps1
```

Output yang diharapkan: `SEMUA LULUS (7/7 pemeriksaan Modul 24 Next.js).`
