# Kode · Modul F11 · TypeScript 2: Generics, Utility/Mapped Type & Discriminated Union

Project contoh untuk [materi modul ini](../README.md) menggunakan **TypeScript 7.0** (`tsc --noEmit`) dan **Node.js 26 LTS** untuk mempraktikkan generic dengan `extends`/`keyof`, state machine UI berbasis discriminated union + exhaustiveness checking `never`, utility type (`Pick`, `Omit`, `Partial`, `Required`, `Record`, `ReturnType`, `Awaited`), mapped & conditional type, serta Branded Type untuk keamanan ID domain.

## Prasyarat

| Kebutuhan | Versi | Cek dengan |
|---|---|---|
| Node.js | 26.x LTS | `node --version` |
| pnpm | 10.x | `pnpm --version` |
| TypeScript | 7.0.2 (lokal `devDependencies`) | `pnpm exec tsc --version` |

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
SEMUA LULUS (6/6 pemeriksaan Modul F11).
```

## Struktur

```text
kode/
├── package.json              # konfigurasi ESM & skrip Node 26 + TypeScript 7.0
├── pnpm-lock.yaml            # lockfile deterministik
├── tsconfig.json             # aturan strict TypeScript 7.0 + Node 26 erasable syntax
├── src/
│   ├── async-state-machine.ts # Discriminated union AsyncState & reducer + assertNever
│   ├── branded-types.ts       # Branded IDs (CustomerId, OrderId, IdrAmount), utility & mapped types
│   ├── demo.ts                # demonstrasi CLI
│   └── generics-collection.ts # fungsi generic (indexBy, pluck, PaginatedResponse, Result)
├── test/
│   └── typescript-advanced.test.ts # unit test node:test
└── uji.ps1                   # verifikasi typecheck, test & kelengkapan Modul F11
```

## Versi dependency

- `typescript`: `7.0.2`
- `@types/node`: `26.6.12`
