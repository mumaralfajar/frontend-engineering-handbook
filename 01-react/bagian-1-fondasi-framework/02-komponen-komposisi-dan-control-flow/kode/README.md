# Kode · Modul 02 React · Komponen, Komposisi & Control Flow

Project contoh untuk [materi modul ini](../README.md) menggunakan **React 19.3.1**, **Vite 8.4.2**, **TypeScript 7.0.2**, dan **Vitest 5.1.2** untuk mempraktikkan props terketik ketat, penerusan `ref` langsung sebagai prop React 19 (tanpa `forwardRef`), komposisi `children`, slot props (`actions`, `emptyState`), render props (`renderBadge`), conditional rendering aman bebas angka `0`, serta list rendering berbasis `key` stabil.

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
SEMUA LULUS (7/7 pemeriksaan Modul 02 React).
```

## Struktur

```text
kode/
├── index.html                    # HTML entrypoint
├── package.json                  # skrip dev, build, typecheck & test
├── pnpm-lock.yaml                # lockfile deterministik
├── tsconfig.json                 # konfigurasi strict TypeScript 7.0 + Vite
├── vite.config.ts                # konfigurasi Vite 8 + plugin-react + Vitest Happy DOM
├── src/
│   ├── components/
│   │   ├── booking-list.tsx       # daftar booking dengan key stabil & renderBadge prop
│   │   ├── panel-layout.tsx       # komposisi children + slot actions/emptyState
│   │   └── search-input.tsx       # komponen input menerima ref langsung sebagai prop React 19
│   ├── app.tsx                   # integrasi filter, callback check-in & komposisi
│   ├── main.tsx                  # mounting createRoot + StrictMode
│   └── styles.css                # styling panel antrean
├── test/
│   └── composition.test.tsx      # pengujian Vitest + Testing Library + user-event
└── uji.ps1                       # verifikasi typecheck, build, test & header Modul 02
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
