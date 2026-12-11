# Solusi Latihan 2 · Refaktor Perang `!important` ke Cascade Layers (`@layer`)

Solusi untuk **Latihan 2 · [Menengah]** pada [materi modul F04](../../README.md).

## Kenapa solusinya begini

Pada arsitektur CSS konvensional, utility `.u-danger` `(0, 1, 0)` tidak sanggup mengalahkan selector komponen spesifik `#app .panel .btn.btn-primary` `(1, 3, 0)` tanpa menambah `!important`. Dengan mendeklarasikan urutan `@layer reset, tokens, base, components, utilities;` di baris paling atas, setiap aturan di layer `utilities` menang secara deterministik atas `components` berapa pun tingginya specificity selector di layer sebelumnya — menghilangkan kebutuhan `!important` sekaligus menjaga prioritas tetap dapat diprediksi.

## Menguji

```powershell
npm test
```
