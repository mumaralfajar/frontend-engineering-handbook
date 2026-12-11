# Kode · Modul F12 · Tooling Modern: Node.js, pnpm, Bundler, Vite & Linter

Project contoh untuk [materi modul ini](../README.md) menggunakan **Node.js 26 LTS**, **pnpm 10**, **Vite 8** (Rolldown + Oxc), **TypeScript 7.0**, dan **Biome 2** untuk mempraktikkan tree-shaking nyata, code splitting lewat `import()` dinamis, audit variabel lingkungan `VITE_*`, serta pemeriksaan kualitas kode otomatis.

## Prasyarat

| Kebutuhan                 | Versi                        | Cek dengan                 |
| ------------------------- | ---------------------------- | -------------------------- |
| Node.js                   | 26.x LTS                     | `node --version`           |
| pnpm                      | 10.x                         | `pnpm --version`           |
| Vite / Biome / TypeScript | `8.4.2` / `2.6.10` / `7.0.2` | `pnpm exec vite --version` |

## Menjalankan

```powershell
pnpm install
pnpm run dev
```

Buka URL lokal yang dicetak Vite di terminal (default `http://localhost:5173`), atau uji hasil build production melalui `pnpm run build` diikuti `pnpm run preview`.

## Menguji

```powershell
pnpm run typecheck
pnpm run lint
pnpm run build
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (7/7 pemeriksaan Modul F12).
```

## Struktur

```text
kode/
├── .env.example          # contoh konfigurasi client non-rahasia
├── biome.json            # konfigurasi formatter & linter Biome 2.6.10
├── index.html            # entry HTML halaman demo Vite 8
├── package.json          # skrip dev, build, preview, typecheck, lint, test
├── pnpm-lock.yaml        # lockfile deterministik bebas phantom dependency
├── tsconfig.json         # konfigurasi strict TypeScript 7.0 (moduleResolution bundler)
├── vite.config.ts        # konfigurasi build Vite 8 + Rolldown
├── src/
│   ├── env-config.ts     # validasi VITE_* & deteksi kebocoran kunci rahasia
│   ├── heavy-report.ts   # modul terpisah yang di-load dinamis (code splitting)
│   ├── main.ts           # entrypoint UI aplikasi Vite
│   ├── math-utils.ts     # utilitas aktif + simbol mati untuk pembuktian tree-shaking
│   └── styles.css        # stylesheet halaman demo
├── test/
│   └── tooling.test.ts   # verifikasi env audit, tree-shaking & code splitting Vite 8
└── uji.ps1               # skrip verifikasi lengkap Modul F12
```

## Versi dependency

- `vite`: `8.4.2`
- `@biomejs/biome`: `2.6.10`
- `typescript`: `7.0.2`
- `@types/node`: `26.6.12`
