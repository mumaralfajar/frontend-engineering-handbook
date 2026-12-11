# Kode · Modul F01 · Cara kerja browser, HTTP & web platform

Project contoh untuk [materi modul ini](../README.md). Semua server hanya mendengarkan di `127.0.0.1`.

## Prasyarat

| Kebutuhan | Versi | Cek dengan |
|---|---|---|
| Node.js | 26.x LTS | `node --version` |
| PowerShell | 7.x (`pwsh`) atau 5.1 | `$PSVersionTable.PSVersion` |

Tidak perlu `pnpm install` atau Docker karena project ini hanya memakai modul bawaan Node.js 26 (`node:http`, `node:crypto`, `node:test`).

## Menjalankan

```powershell
# Menyalakan app server (127.0.0.1:3101) dan API server (127.0.0.1:3102)
npm start
```

Buka `http://127.0.0.1:3101` di browser lalu amati tab Network di DevTools saat menekan empat tombol lab. Hentikan dengan `Ctrl+C`.

## Menguji

```powershell
npm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F01).
```

## Struktur

```text
kode/
├── public/
│   └── index.html              # halaman demo DevTools (ETag, CORS preflight, HttpOnly, compositor)
├── src/
│   ├── api-server.mjs          # HTTP API server dengan CORS allow-list, ETag/304, Set-Cookie
│   ├── app-server.mjs          # static app server di origin berbeda
│   ├── cache-etag.mjs          # preset Cache-Control dan generator strong ETag
│   ├── cookie-builder.mjs      # pembentuk Set-Cookie aman
│   ├── cors-policy.mjs         # evaluator CORS dan preflight OPTIONS
│   └── lab-servers.mjs         # entrypoint gabungan 3101 + 3102
└── test/
    └── http-platform.test.mjs  # test node:test otomatis
```

## Versi dependency

Tidak ada package pihak ketiga. Hanya modul bawaan Node.js 26.
