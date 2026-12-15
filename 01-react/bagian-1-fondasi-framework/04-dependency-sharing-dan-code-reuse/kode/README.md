# Kode · Modul 04 React · Dependency Sharing & Code Reuse

Project contoh untuk [materi modul ini](../README.md) menggunakan **React 19.3.1**, **Vite 8.4.2**, **TypeScript 7.0.2**, dan **Vitest 5.1.2** untuk mempraktikkan ekstraksi logika menjadi Custom Hook (`use-booking-filter.ts`), pemisahan `TenantStateContext` dan `TenantDispatchContext` menggunakan `<Context value={...}>` langsung React 19 tanpa `.Provider`, serta pola **Compound Components** aksesibel (`booking-tabs.tsx`).

## Prasyarat

| Kebutuhan | Versi | Cek dengan |
|---|---|---|
| Node.js | 26.x LTS | `node --version` |
| pnpm | 10.x | `pnpm --version` |
| TypeScript | `7.0.2` (lokal `devDependencies`) | `pnpm exec tsc --version` |
| Vite / React | `8.4.2` / `19.3.1` | `pnpm exec vite --version` |

## Menjalankan

```powershell
pnpm install
pnpm run dev
```

## Menguji

```powershell
pnpm run typecheck
pnpm run build
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 04 React).
```

## Struktur

```text
kode/
├── index.html                        # HTML entrypoint
├── package.json                      # skrip dev, build, typecheck & test
├── pnpm-lock.yaml                    # lockfile deterministik
├── tsconfig.json                     # konfigurasi strict TypeScript 7.0 + Vite
├── vite.config.ts                    # konfigurasi Vite 8 + plugin-react + Vitest Happy DOM
├── src/
│   ├── components/
│   │   └── booking-tabs.tsx          # Compound Components tablist aksesibel (ARIA + useId)
│   ├── context/
│   │   └── tenant-context.tsx        # Split State/Dispatch Context dengan React 19 <Context value>
│   ├── hooks/
│   │   └── use-booking-filter.ts     # Custom Hook filter daftar booking bebas DOM
│   ├── app.tsx                       # integrasi TenantProvider, tabs & filter
│   ├── main.tsx                      # mounting createRoot + StrictMode
│   └── styles.css                    # styling konsol
├── test/
│   └── reuse-context.test.tsx        # pengujian renderHook, nol re-render dispatch & ARIA tabs
└── uji.ps1                           # verifikasi typecheck, build, test & header Modul 04
```

## Versi dependency

- `react`: `19.3.1`
- `react-dom`: `19.3.1`
- `@vitejs/plugin-react`: `6.3.1`
- `vite`: `8.4.2`
- `vitest`: `5.1.2`
- `typescript`: `7.0.2`
- `happy-dom`: `21.0.4`
- `@testing-library/react`: `16.3.3`
- `@testing-library/user-event`: `14.6.15`
