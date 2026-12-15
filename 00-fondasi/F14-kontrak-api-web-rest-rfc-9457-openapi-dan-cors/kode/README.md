# Kode · Modul F14 · Kontrak API Web: REST, RFC 9457, OpenAPI & CORS

Project contoh untuk [materi modul ini](../README.md) menggunakan **TypeScript 7.0** dan **Node.js 26 LTS** untuk membangkitkan kontrak tipe TypeScript dari spesifikasi OpenAPI 3.1 (`scripts/generate-openapi-types.ts`), mem-parse error standar **RFC 9457 Problem Details**, memetakan wire DTO menjadi model domain UI lewat **Anti-Corruption Layer** beserta konversi zona waktu **UTC → WIB/WITA/WIT**, serta menguji mock server REST dengan `Idempotency-Key`, cursor pagination, dan CORS allowlist (`Vary: Origin`).

## Prasyarat

| Kebutuhan | Versi | Cek dengan |
|---|---|---|
| Node.js | 26.x LTS | `node --version` |
| pnpm | 10.x | `pnpm --version` |
| TypeScript | `7.0.2` | `pnpm exec tsc --version` |

## Menjalankan

```powershell
pnpm install
pnpm run codegen
pnpm start
```

## Menguji

```powershell
pnpm run codegen
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F14).
```

## Struktur

```text
kode/
├── openapi.json                        # spesifikasi OpenAPI 3.1 sumber kontrak API
├── package.json                        # skrip codegen, start, typecheck & test
├── pnpm-lock.yaml                      # lockfile deterministik
├── tsconfig.json                       # konfigurasi strict TypeScript 7.0 + Node 26
├── scripts/
│   └── generate-openapi-types.ts       # generator deterministik OpenAPI -> .d.ts (Node 26)
├── src/
│   ├── generated/
│   │   └── api-schema.d.ts             # tipe otomatis hasil codegen openapi.json
│   ├── demo.ts                         # demo CLI lengkap terhadap mock server lokal
│   ├── order-acl.ts                    # Anti-Corruption Layer & konversi UTC -> WIB/WITA/WIT
│   ├── problem-details.ts              # parser aman RFC 9457 application/problem+json
│   └── rest-mock-server.ts             # server REST: cursor pagination, idempotency, 422 & CORS
├── test/
│   └── api-contract.test.ts            # integration test node:test
└── uji.ps1                             # verifikasi codegen, typecheck, test & header Modul F14
```

## Versi dependency

- `typescript`: `7.0.2`
- `@types/node`: `26.6.12`
