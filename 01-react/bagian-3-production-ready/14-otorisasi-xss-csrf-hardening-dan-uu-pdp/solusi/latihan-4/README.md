<!-- File: README.md -->
# Solusi Latihan 4 · Masking NIK/Telepon & Redaksi Log UU PDP (`BR-05`)

Me-mask NIK, nomor telepon, serta menyensor field PII sebelum payload ditulis ke log atau telemetri browser.

Mengapa pola ini dipakai: UU No. 27 Tahun 2022 (UU PDP) dan aturan `BR-05` melarang paparan data pribadi mentah di layar operator non-berwenang maupun di log observabilitas.

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
