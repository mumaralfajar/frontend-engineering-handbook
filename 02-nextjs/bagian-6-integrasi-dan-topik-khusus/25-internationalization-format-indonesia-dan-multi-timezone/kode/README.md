# Kode Lab Modul 25: Internationalization (i18n), Format Indonesia & Multi-Timezone

Lab ini mendemonstrasikan pola App Router `[locale]` (`id`/`en`) ala `next-intl` (implementasi zero-dependency), deteksi locale di `proxy.ts`, pemisahan kamus Server vs Client, metadata `hreflang`, dan pemformatan Rupiah serta WIB/WITA/WIT yang deterministik.

## Prasyarat & Dependensi Ter-pin

- Node.js `>= 26` dan pnpm `>= 10`
- `next@16.5.1`, `react@19.3.1`, `typescript@7.0.2`, `vitest@5.1.2`

## Menjalankan Pengujian

```powershell
.\uji.ps1
```

Output yang diharapkan: `SEMUA LULUS (7/7 pemeriksaan Modul 25 Next.js).`
