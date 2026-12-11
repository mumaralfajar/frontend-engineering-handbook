# Kode · Modul F06 · JavaScript 1: variabel, fungsi, closure & scope

Project contoh untuk [materi modul ini](../README.md) guna menguji perilaku Temporal Dead Zone (TDZ), perbedaan primitive vs reference, pola closure (`createCounterFactory`, `createRateLimiter`, `createMemoizer`, `createOnce`), bug `this` terlepas vs lexical `this`, akar masalah stale closure, serta deteksi siklus modul ESM.

## Prasyarat

| Kebutuhan | Versi | Cek dengan |
|---|---|---|
| Node.js | 26.x LTS | `node --version` |
| PowerShell | 7.x (`pwsh`) atau 5.1 | `$PSVersionTable.PSVersion` |

## Menjalankan

```powershell
npm start
```

Perintah ini menjalankan `src/demo.mjs` dan mencetak demonstrasi TDZ, `this`, stale vs fresh closure, rate limiter, memoizer, dan pelacak siklus ESM.

## Menguji

```powershell
npm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F06).
```

## Struktur

```text
kode/
├── src/
│   ├── closure-patterns.mjs  # pola produksi: rate limiter, memoizer LRU, createOnce
│   ├── demo.mjs              # demo CLI interaktif semua konsep F06
│   ├── esm-graph.mjs         # detektor circular dependency grafik ES Modules
│   └── scope-and-this.mjs    # TDZ, primitive vs reference, this binding, stale closure
├── test/
│   └── js-core.test.mjs      # suite unit test berbasis node:test (10 test)
└── uji.ps1                   # skrip verifikasi otomatis Modul F06
```

## Versi dependency

Tidak ada package pihak ketiga. Hanya modul bawaan Node.js 26.
