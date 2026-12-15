# Kode · Modul 01 React · Anatomi Project & Mental Model Rendering

Project contoh untuk [materi modul ini](../README.md) menggunakan **React 19.3.1**, **Vite 8.4.2**, **TypeScript 7.0.2**, dan **Vitest 5.1.2** guna memperlihatkan struktur aplikasi SPA **AntreRapi Console**, perbedaan JSX menjadi `ReactElement`, mekanisme `<StrictMode>`, serta fungsi render murni beserta aturan integer IDR (`BR-02`) dan konversi UTC ke WIB/WITA/WIT (`BR-03`).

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

Buka URL lokal yang dicetak oleh Vite di browser (default `http://localhost:5173`), lalu tekan `Ctrl+C` untuk berhenti.

## Menguji

```powershell
pnpm run typecheck
pnpm run build
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 01 React).
```

## Struktur

```text
kode/
├── index.html                  # HTML entrypoint dengan <div id="root">
├── package.json                # skrip dev, build, typecheck & test
├── pnpm-lock.yaml              # lockfile deterministik
├── tsconfig.json               # konfigurasi strict TypeScript 7.0 + Vite
├── vite.config.ts              # konfigurasi Vite 8 + plugin-react + Vitest Happy DOM
├── src/
│   ├── components/
│   │   └── service-card.tsx     # komponen presentasional murni
│   ├── domain/
│   │   └── booking.ts          # formatter IDR integer & zona waktu WIB/WITA/WIT
│   ├── app.tsx                 # shell konsol AntreRapi
│   ├── main.tsx                # mounting ReactDOM.createRoot + StrictMode
│   └── styles.css              # styling dasar konsol
├── test/
│   └── app.test.tsx            # suite Vitest + Testing Library
└── uji.ps1                     # verifikasi typecheck, build, test & header Modul 01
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
