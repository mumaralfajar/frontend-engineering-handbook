# Kode · Modul F13 · Dasar Testing Web: Vitest & DOM Testing

Project contoh untuk [materi modul ini](../README.md) menggunakan **Vitest 5**, **Happy DOM**, **Testing Library (`@testing-library/dom`)**, dan **TypeScript 7.0** untuk mempraktikkan unit test logika bisnis Rupiah IDR, `vi.useFakeTimers()` pada debounce + `AbortController`, pengujian DOM semantik tanpa selector CSS internal, serta mocking HTTP boundary `fetch`.

## Prasyarat

| Kebutuhan | Versi | Cek dengan |
|---|---|---|
| Node.js | 26.x LTS | `node --version` |
| pnpm | 10.x | `pnpm --version` |
| Vitest / Happy DOM / Testing Library | `5.1.2` / `21.0.4` / `10.4.2` | `pnpm exec vitest --version` |

## Menguji

```powershell
pnpm install
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F13).
```

## Struktur

```text
kode/
├── package.json              # konfigurasi Vitest 5, Happy DOM & Testing Library
├── pnpm-lock.yaml            # lockfile deterministik
├── tsconfig.json             # aturan strict TypeScript 7.0 + bundler resolution
├── vitest.config.ts          # konfigurasi environment happy-dom & restoreMocks
├── src/
│   ├── booking-widget.ts     # widget form antrean semantik (role, label, aria-live)
│   ├── catalog-client.ts     # client HTTP fetch + HttpStatusError & AbortSignal
│   ├── debounce-search.ts    # debouncer pencarian + AbortController & dispose
│   └── pricing.ts            # kalkulator faktur integer IDR + formatRupiah
├── test/
│   ├── booking-widget.test.ts  # DOM integration test via getByRole & getByLabelText
│   ├── catalog-client.test.ts  # boundary test fetch mock, status error 503 & AbortSignal
│   ├── debounce-search.test.ts # test deterministik vi.useFakeTimers & spyOn
│   └── pricing.test.ts         # unit test logika harga murni
└── uji.ps1                   # verifikasi typecheck, Vitest & kelengkapan Modul F13
```

## Versi dependency

- `vitest`: `5.1.2`
- `vite`: `8.4.2`
- `happy-dom`: `21.0.4`
- `@testing-library/dom`: `10.4.2`
- `typescript`: `7.0.2`
- `@types/node`: `26.6.12`
