# Kode · Modul F02 · HTML semantik & aksesibilitas dasar

Project contoh untuk [materi modul ini](../README.md).

## Prasyarat

| Kebutuhan | Versi | Cek dengan |
|---|---|---|
| Node.js | 26.x LTS | `node --version` |
| PowerShell | 7.x (`pwsh`) atau 5.1 | `$PSVersionTable.PSVersion` |

## Menjalankan

```powershell
npm start
```

Buka `http://127.0.0.1:3103`, lalu navigasikan seluruh halaman hanya memakai keyboard (`Tab`, `Shift+Tab`, `Enter`) dan amati skip link serta focus ring.

## Menguji

```powershell
npm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F02).
```

## Struktur

```text
kode/
├── public/
│   ├── app.js           # validasi form, update aria-invalid, focus ke error pertama
│   ├── index.html       # form & landmark HTML semantik lengkap
│   └── styles.css       # skip-link, :focus-visible, warna WCAG AA
├── src/
│   ├── a11y-checker.mjs # auditor semantik statis & kalkulator kontras WCAG 2.2
│   └── server.mjs       # server statis lokal (127.0.0.1:3103)
└── test/
    └── a11y.test.mjs    # test node:test otomatis
```

## Versi dependency

Tidak ada package pihak ketiga. Hanya modul bawaan Node.js 26.
