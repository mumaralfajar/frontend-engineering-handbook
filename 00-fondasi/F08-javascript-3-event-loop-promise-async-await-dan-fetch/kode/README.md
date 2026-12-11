# Kode · Modul F08 · JavaScript 3: Event Loop, Promise, `async`/`await` & `fetch`

Project contoh untuk [materi modul ini](../README.md) guna membuktikan urutan eksekusi Event Loop, agregasi `Promise.allSettled`/`Promise.any`/`Promise.race`, pembungkus `fetchJson` yang mengecek `res.ok`, backoff retry khusus error transien, serta pembatalan request lama memakai `AbortController`.

## Prasyarat

| Kebutuhan | Versi | Cek dengan |
|---|---|---|
| Node.js | 26.x LTS | `node --version` |
| PowerShell | 7.x (`pwsh`) atau 5.1 | `$PSVersionTable.PSVersion` |

## Menjalankan

```powershell
npm start
```

Menyalakan mock HTTP server lokal pada `http://127.0.0.1:3108` dengan endpoint `/health`, `/api/search?q=...&delay=...`, `/api/flaky`, dan `/api/status/:code`. Hentikan dengan `Ctrl+C`.

## Menguji

```powershell
npm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F08).
```

## Struktur

```text
kode/
├── src/
│   ├── event-loop-order.mjs    # demonstrasi urutan sync -> microtask -> macrotask
│   ├── http-client.mjs         # HttpError, fetchJson, fetchWithRetry, LatestSearchController
│   ├── mock-api.mjs            # server mock HTTP lokal (127.0.0.1:3108)
│   └── promise-combinators.mjs # Promise.allSettled, Promise.any, raceWithCleanTimeout
├── test/
│   └── async-fetch.test.mjs    # suite integrasi + unit berbasis node:test (11 test)
└── uji.ps1                     # skrip verifikasi otomatis Modul F08
```

## Versi dependency

Tidak ada package pihak ketiga. Hanya modul bawaan Node.js 26.
