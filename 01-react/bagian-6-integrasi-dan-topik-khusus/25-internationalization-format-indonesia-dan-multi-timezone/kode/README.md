# Kode Modul 25 — Internationalization (i18n), Format Indonesia & Multi-Timezone

Proyek referensi AntreRapi untuk lokalisasi ID/EN dengan lazy loading namespace, pluralization via `Intl.PluralRules`, pemformatan Rupiah bebas floating-point (`Intl.NumberFormat('id-ID')`), dan konversi jadwal lintas WIB/WITA/WIT secara deterministik.

## Struktur Berkas

- [src/i18n/dictionaries.ts](src/i18n/dictionaries.ts) — Loader namespace kamus lazy (`common`, `booking`), interpolasi pesan, `Intl.PluralRules`, dan deteksi arah `ltr`/`rtl`.
- [src/i18n/format-indonesia.ts](src/i18n/format-indonesia.ts) — Formatter IDR bilangan bulat dan konverter timestamp UTC ke `WIB`/`WITA`/`WIT`.
- [src/app.tsx](src/app.tsx) — UI konsol jadwal multi-timezone dan multi-bahasa AntreRapi.

## Cara Menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run build
pnpm test
.\uji.ps1
```
