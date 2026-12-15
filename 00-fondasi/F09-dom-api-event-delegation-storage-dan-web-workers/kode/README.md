# Kode · Modul F09 · DOM API, Event Delegation, Storage & Web Workers

Project contoh untuk [materi modul ini](../README.md) guna mendemonstrasikan pencegahan layout thrashing, fase propagasi & event delegation, pembungkus Web Storage tahan corrupt JSON/quota serta bebas rahasia, observer browser (`ResizeObserver`, `IntersectionObserver`), dan pemrosesan berat off-main-thread memakai Dedicated Web Worker (`calc-worker.js`) maupun `node:worker_threads`.

## Prasyarat

| Kebutuhan | Versi | Cek dengan |
|---|---|---|
| Node.js | 26.x LTS | `node --version` |
| pnpm | 10.x | `pnpm --version` |
| PowerShell | 7.x (`pwsh`) atau 5.1 | `$PSVersionTable.PSVersion` |

## Menjalankan

```powershell
pnpm start
```

Buka `http://127.0.0.1:3109` di browser untuk menguji render massal 200 elemen lewat `DocumentFragment`, klik delegasi `[data-action]`, `ResizeObserver`/`IntersectionObserver`, `localStorage`, serta Web Worker `calc-worker.js`. Hentikan dengan `Ctrl+C`.

## Menguji

```powershell
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F09).
```

## Struktur

```text
kode/
├── public/
│   ├── app.js          # logika DocumentFragment, delegation, observer, storage, browser Worker
│   ├── calc-worker.js  # Dedicated Web Worker browser untuk perhitungan latar belakang
│   ├── index.html      # halaman lab interaktif DOM, observer & Worker
│   └── styles.css      # stylesheet high-contrast WCAG AA halaman lab
├── src/
│   ├── cpu-worker.mjs     # worker thread Node.js penerima array transaksi
│   ├── dom-patterns.mjs   # detector layout thrashing, batcher, simulator delegation, safe storage
│   ├── server.mjs         # static HTTP server (127.0.0.1:3109) + proteksi path traversal
│   └── worker-runner.mjs  # runner node:worker_threads dengan timeout & terminate bersih
├── test/
│   └── dom-storage-worker.test.mjs  # suite unit & worker thread test berbasis node:test
└── uji.ps1                # skrip verifikasi otomatis Modul F09
```

## Versi dependency

Tidak ada package pihak ketiga. Hanya modul bawaan Node.js 26 dan Web Platform APIs browser.
