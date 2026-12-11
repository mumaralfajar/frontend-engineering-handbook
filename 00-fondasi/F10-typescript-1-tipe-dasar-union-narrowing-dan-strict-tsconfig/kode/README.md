# Kode · Modul F10 · TypeScript 1: Tipe Dasar, Union, Narrowing & Strict `tsconfig`

Project contoh untuk [materi modul ini](../README.md) menggunakan **TypeScript 7.0** (`tsc --noEmit`) dan eksekusi TypeScript native **Node.js 26 LTS** untuk mempraktikkan konfigurasi compiler strict (`strict: true`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, `erasableSyntaxOnly`), `as const` + `satisfies`, batas `unknown` vs `any` vs `never`, serta type narrowing aman.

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
SEMUA LULUS (6/6 pemeriksaan Modul F10).
```

## Struktur

```text
kode/
├── package.json              # konfigurasi ESM & skrip Node 26 + TypeScript 7.0
├── pnpm-lock.yaml            # lockfile deterministik
├── tsconfig.json             # aturan strict TypeScript 7.0 + Node 26 erasable syntax
├── src/
│   ├── config-tokens.ts      # contoh literal types, as const, satisfies & assertNever
│   ├── demo.ts               # skrip demonstrasi CLI
│   └── narrowing.ts          # boundary parser unknown, typeof/in/instanceof, predicates & assertions
├── test/
│   └── typescript-basics.test.ts  # unit test node:test
└── uji.ps1                   # verifikasi typecheck, test & kelengkapan Modul F10
```

## Versi dependency

- `typescript`: `7.0.2`
- `@types/node`: `26.6.12`
