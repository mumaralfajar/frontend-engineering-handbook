# Kode · Modul F07 · JavaScript 2: object, array, immutability & prototipe

Project contoh untuk [materi modul ini](../README.md) guna mendemonstrasikan pembaruan immutable dengan structural sharing, `toSorted()`, `Object.groupBy()`, `Map`/`Set`, perbandingan `Object.is`, aritmetika integer `Money` + `Intl` (`id-ID` & `Asia/Jakarta`), serta inspeksi prototype chain dan `WeakMap`.

## Prasyarat

| Kebutuhan | Versi | Cek dengan |
|---|---|---|
| Node.js | 26.x LTS | `node --version` |
| PowerShell | 7.x (`pwsh`) atau 5.1 | `$PSVersionTable.PSVersion` |

## Menjalankan

```powershell
npm start
```

Perintah di atas menjalankan `src/demo.mjs` dan mencetak hasil pemeriksaan structural sharing, `toSorted`, `Object.is`, `0.1 + 0.2`, kalkulasi PPN 11% integer, serta rantai prototipe.

## Menguji

```powershell
npm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F07).
```

## Struktur

```text
kode/
├── src/
│   ├── demo.mjs               # contoh CLI seluruh fitur data & Intl
│   ├── immutability-lab.mjs   # structural sharing, toSorted, Object.groupBy, Map/Set, Object.is
│   ├── money-intl.mjs         # class Money integer + Intl NumberFormat/DateTimeFormat Indonesia
│   └── prototype-weakmap.mjs  # inspeksi prototype chain & cache metadata WeakMap
├── test/
│   └── data-structures.test.mjs  # suite unit test berbasis node:test (11 test)
└── uji.ps1                    # skrip verifikasi otomatis Modul F07
```

## Versi dependency

Tidak ada package pihak ketiga. Hanya modul bawaan Node.js 26.
