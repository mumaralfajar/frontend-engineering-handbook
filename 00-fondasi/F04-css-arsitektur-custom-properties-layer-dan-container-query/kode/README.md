# Kode · Modul F04 · CSS arsitektur: Custom Properties, `@layer` & Container Query

Project contoh untuk [materi modul ini](../README.md) guna mengukur specificity CSS Selectors Level 4, memverifikasi prioritas Cascade Layers (`@layer`), mengaudit tema Dual Light/Dark 2-tier design token terhadap WCAG AA, serta memeriksa keamanan animasi compositor GPU.

## Prasyarat

| Kebutuhan | Versi | Cek dengan |
|---|---|---|
| Node.js | 26.x LTS | `node --version` |
| PowerShell | 7.x (`pwsh`) atau 5.1 | `$PSVersionTable.PSVersion` |

## Menjalankan

```powershell
npm start
```

Buka `http://127.0.0.1:3105` untuk melihat `@layer`, switch tema gelap/terang berbasis Custom Properties, slider komponen `@container`, dan state `:has()`. Hentikan dengan `Ctrl+C`.

## Menguji

```powershell
npm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F04).
```

## Struktur

```text
kode/
├── public/
│   ├── architecture.css    # @layer, 2-tier Light/Dark token, @container, :has(), reduced-motion
│   ├── index.html          # demo interaktif tema, container slider, dan checkbox :has()
│   └── theme.js            # toggle data-theme dan slider max-width wadah @container
├── src/
│   ├── cascade-engine.mjs  # parser specificity, resolver Cascade Level 5, validator token & motion
│   └── server.mjs          # HTTP static server + /api/specificity pada 127.0.0.1:3105
├── test/
│   └── css-architecture.test.mjs  # test suite node:test otomatis
└── uji.ps1                 # skrip verifikasi otomatis Modul F04
```

## Versi dependency

Tidak ada package pihak ketiga. Hanya modul bawaan Node.js 26.
