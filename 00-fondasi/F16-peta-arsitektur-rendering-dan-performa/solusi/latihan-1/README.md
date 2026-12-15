# Solusi Latihan 1 · Evaluator Core Web Vitals (`cwv-evaluator.ts`)

## Mengapa pendekatannya seperti ini?

1. **Pemisahan metrik inti vs metrik diagnostik:** Sesuai dokumentasi `web.dev`, Core Web Vitals inti terdiri dari **LCP** (`<= 2500 ms`), **INP** (`<= 200 ms`), dan **CLS** (`<= 0.1`). **TTFB** (`<= 800 ms`) tetap dievaluasi dan dilaporkan sebagai metrik pendukung karena lonjakan TTFB kerap menjadi penyebab awal membengkaknya LCP.
2. **Validasi input numerik di awal:** Nilai `NaN`, `Infinity`, atau bilangan negatif ditolak eksplisit memakai `RangeError` supaya data telemetri RUM yang korup tidak menghasilkan status `'good'` palsu.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
