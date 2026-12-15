# Kode · Modul F16 · Peta Arsitektur Rendering & Performa

Project contoh untuk [materi modul ini](../README.md) menggunakan **TypeScript 7.0** dan **Node.js 26 LTS** untuk memodelkan pengambilan keputusan spektrum rendering (**CSR**, **SSG**, **ISR**, **SSR**, **Streaming SSR**, **PPR**) beserta pemetaannya ke React 19 + Vite 8, Next.js 16.5 App Router, dan Angular 22, mengevaluasi ambang **Core Web Vitals** (`LCP`, `INP`, `CLS`, `TTFB`) dan budget JS awal, serta mendemonstrasikan perbandingan waktu respons chunk pertama antara `/csr`, `/ssr`, dan `/stream`.

## Prasyarat

| Kebutuhan | Versi | Cek dengan |
|---|---|---|
| Node.js | 26.x LTS | `node --version` |
| pnpm | 10.x | `pnpm --version` |
| TypeScript | `7.0.2` (lokal `devDependencies`) | `pnpm exec tsc --version` |

## Menjalankan

```powershell
pnpm install
pnpm start
```

## Menguji

```powershell
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F16).
```

## Struktur

```text
kode/
├── package.json              # konfigurasi ESM & skrip Node 26 + TypeScript 7.0
├── pnpm-lock.yaml            # lockfile deterministik
├── tsconfig.json             # aturan strict TypeScript 7.0 + Node 26
├── src/
│   ├── cwv-budget.ts         # evaluator Core Web Vitals & budget ukuran bundle awal
│   ├── demo.ts               # skrip demonstrasi CLI perbandingan CSR vs SSR vs Streaming
│   ├── rendering-advisor.ts  # mesin keputusan strategi rendering & pemetaan 3 track
│   └── ssr-stream-demo.ts    # server HTTP Node 26 untuk /csr, /ssr, dan /stream
├── test/
│   └── rendering-cwv.test.ts # integration & unit test node:test
└── uji.ps1                   # verifikasi typecheck, test & kelengkapan Modul F16
```

## Versi dependency

- `typescript`: `7.0.2`
- `@types/node`: `26.6.12`
