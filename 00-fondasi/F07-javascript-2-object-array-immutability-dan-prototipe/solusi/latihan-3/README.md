# Solusi Latihan 3 · Kalkulasi Invoice Rupiah Integer & Format `Intl` Indonesia

Solusi untuk **Latihan 3 · [Menengah]** pada [materi modul F07](../../README.md).

## Kenapa solusinya begini

Representasi floating-point biner IEEE-754 menghasilkan galat pembulatan kecil (`0.1 + 0.2 === 0.30000000000000004`) yang dilarang keras pada total invoice, diskon, maupun perhitungan pajak PPN. Menyimpan setiap nilai uang dalam satuan integer Rupiah utuh (`Number.isSafeInteger`), membulatkan PPN lewat basis point integer (`1100 / 10000`), serta memformat hasil lewat `Intl.NumberFormat('id-ID')` dan `Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta' })` menjaga presisi akuntansi maupun konsistensi zona waktu WIB.

## Menguji

```powershell
npm test
```
