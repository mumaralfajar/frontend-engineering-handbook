# Kode · Modul 05 React · Routing & Navigasi (`react-router` v8)

Project contoh untuk [materi modul ini](../README.md) menggunakan **React 19.3.1**, **React Router 8.5.4** (impor dari `react-router` dan `react-router/dom`), **Vite 8.4.2**, **TypeScript 7.0.2**, dan **Vitest 5.1.2** untuk mempraktikkan URL `searchParams` sebagai Single Source of Truth, nested `<Outlet />`, `loader` dan `action` dengan `<Form>`, serta route-based lazy loading dan `ErrorBoundary` 404.

## Prasyarat

| Kebutuhan | Versi | Cek dengan |
|---|---|---|
| Node.js | 26.x LTS | `node --version` |
| pnpm | 10.x | `pnpm --version` |
| TypeScript / Vite | `7.0.2` / `8.4.2` | `pnpm exec tsc --version` |
| React / React Router | `19.3.1` / `8.5.4` | `pnpm list react-router` |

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
SEMUA LULUS (7/7 pemeriksaan Modul 05 React).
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
│   ├── domain/
│   │   └── booking-data.ts           # store booking lokal & parser URLSearchParams
│   ├── routes/
│   │   ├── booking-detail-page.tsx   # rute detail lazy loaded + 404 Response
│   │   ├── bookings-page.tsx         # loader, action check-in, & filter searchParams
│   │   └── console-layout.tsx        # nested layout NavLink, Outlet & ErrorBoundary
│   ├── main.tsx                      # createBrowserRouter + RouterProvider (react-router/dom)
│   ├── router.tsx                    # definisi rute & route-based lazy loading
│   └── styles.css                    # styling konsol & active NavLink
├── test/
│   └── routing.test.tsx              # integration test createMemoryRouter + user-event
└── uji.ps1                           # verifikasi typecheck, build, test & header Modul 05
```

## Versi dependency

- `react`: `19.3.1`
- `react-dom`: `19.3.1`
- `react-router`: `8.5.4`
- `@vitejs/plugin-react`: `6.3.1`
- `vite`: `8.4.2`
- `vitest`: `5.1.2`
- `typescript`: `7.0.2`
- `happy-dom`: `21.0.4`
- `@testing-library/react`: `16.3.3`
- `@testing-library/user-event`: `14.6.15`
