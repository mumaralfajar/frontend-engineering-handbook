# Kode · Modul F03 · CSS modern: Box Model, Flexbox & Grid

Project contoh untuk [materi modul ini](../README.md) guna memverifikasi dimensi Box Model, margin collapse, fungsi `clamp()`, diagnosa Stacking Context, serta pelacakan kolom CSS Grid (`auto-fit`, `auto-fill`, `subgrid`).

## Prasyarat

| Kebutuhan | Versi | Cek dengan |
|---|---|---|
| Node.js | 26.x LTS | `node --version` |
| PowerShell | 7.x (`pwsh`) atau 5.1 | `$PSVersionTable.PSVersion` |

## Menjalankan

```powershell
npm start
```

Buka `http://127.0.0.1:3104` di browser untuk menguji App Shell, Flexbox truncation, kartu `subgrid`, dan visualisasi jebakan Stacking Context. Hentikan dengan `Ctrl+C`.

## Menguji

```powershell
npm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F03).
```

## Struktur

```text
kode/
├── public/
│   ├── index.html               # halaman demo App Shell, Flexbox toolbar, Grid & Stacking Context
│   └── layout.css               # aturan CSS modern: border-box, 100dvh, minmax(), subgrid
├── src/
│   ├── css-layout-analyzer.mjs  # fungsi kalkulasi Box Model, clamp(), Stacking Context & Grid tracks
│   └── server.mjs               # HTTP static server + /api/layout-metrics di 127.0.0.1:3104
├── test/
│   └── css-layout.test.mjs      # suite unit test berbasis node:test
└── uji.ps1                      # skrip verifikasi otomatis Modul F03
```

## Versi dependency

Tidak ada package pihak ketiga. Hanya modul bawaan Node.js 26.
