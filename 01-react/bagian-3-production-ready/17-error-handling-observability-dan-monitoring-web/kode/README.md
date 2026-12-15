<!-- File: README.md -->
# Kode Modul 17 · Error Handling, Observability & Monitoring Web

Proyek pendamping AntreRapi Console untuk Modul 17 (Vite 8 hidden source maps + React 19.3 + `react-error-boundary` 6 + W3C `traceparent` + PII-redacted error reporting + RUM Web Vitals + MSW 3 + Vitest 5).

## Prasyarat

- Node.js `>= 26`
- pnpm `>= 10`

## Versi dependency

| Paket | Versi terpasang | Peran |
|---|---|---|
| `react-error-boundary` | `6.1.7` | Error Boundary per widget dengan `resetErrorBoundary` |
| `react` / `react-dom` | `19.3.1` | Runtime UI |
| `msw` | `3.0.11` | Verifikasi propagasi header W3C `traceparent` |
| `jsdom` | `31.3.0` | DOM environment untuk ErrorBoundary & global listener |
| `typescript` / `vite` / `vitest` | `7.0.2` / `8.4.2` / `5.1.2` | Tooling, bundler (`sourcemap: 'hidden'`), dan test runner |

## Menjalankan lokal

```powershell
pnpm install --frozen-lockfile
pnpm dev
pnpm run typecheck
pnpm run build
pnpm test
```

Atau jalankan seluruh pemeriksaan modul sekaligus:

```powershell
pwsh -NoProfile -File .\uji.ps1
```

## Hasil yang diharapkan

- `pnpm run typecheck` dan `pnpm run build` (menghasilkan `dist/assets/*.js.map` tersembunyi tanpa referensi `sourceMappingURL` di `.js` publik) selesai dengan exit code 0.
- `pnpm test` lulus 3/3 test pada `test/observability.test.tsx`.
- `pwsh -NoProfile -File .\uji.ps1` menampilkan `SEMUA LULUS (7/7 pemeriksaan Modul 17 React).`.
