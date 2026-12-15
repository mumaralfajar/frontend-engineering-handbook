<!-- File: README.md -->
# Solusi Latihan 1 · Evaluator Anggaran Core Web Vitals

Menggunakan fungsi murni untuk menilai apakah metrik LCP (`<= 2500ms`), INP (`<= 200ms`), dan CLS (`<= 0.1`) masih di batas hijau agar mudah dijalankan sebagai performance gate di CI.


Mengapa pola ini dipakai: menyandikan ambang LCP, INP, dan CLS dalam fungsi murni mempermudah integrasi anggaran performa ke automated gate.
```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
