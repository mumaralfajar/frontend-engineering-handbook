<!-- File: README.md -->
# Solusi Latihan 1 · Unit Test Kalkulator Tarif Integer IDR (`BR-02`)

Menguji fungsi murni `calculateDiscountedTotal` dengan berbagai batas diskon (`0%`, `10%`, `100%`) dan input tidak valid.

Mengapa pola ini dipakai: logika bisnis murni seperti perhitungan rupiah (`BR-02`) paling cepat dan deterministik diuji pada lapisan unit tanpa overhead DOM.

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
