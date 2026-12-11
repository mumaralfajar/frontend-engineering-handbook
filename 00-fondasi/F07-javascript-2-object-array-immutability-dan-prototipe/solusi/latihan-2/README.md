# Solusi Latihan 2 · Structural Sharing Nested State & Perbandingan `structuredClone`

Solusi untuk **Latihan 2 · [Menengah]** pada [materi modul F07](../../README.md).

## Kenapa solusinya begini

Spread operator (`{ ...obj }`) hanya melakukan shallow copy sehingga properti bersarang ikut berbagi referensi — namun pada pembaruan immutable terarah (structural sharing), kita sengaja **mengganti referensi pada jalur yang berubah saja** sambil **mempertahankan referensi node tetangga** (`Object.is` tetap `true`). Sebaliknya `structuredClone()` menduplikasi seluruh pohon node tanpa terkecuali, sehingga membatalkan memoization komponen anak yang datanya sebenarnya tidak berubah.

## Menguji

```powershell
npm test
```
