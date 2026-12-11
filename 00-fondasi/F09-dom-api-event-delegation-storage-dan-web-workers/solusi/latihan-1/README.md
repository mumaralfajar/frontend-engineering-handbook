# Solusi Latihan 1 · Penjadwal Batch DOM Anti Layout Thrashing

Solusi untuk **Latihan 1 · [Dasar]** pada [materi modul F09](../../README.md).

## Kenapa solusinya begini

Membaca properti geometri layout (`offsetWidth`, `getBoundingClientRect`) tepat sesudah menulis gaya DOM memaksa browser melakukan **forced synchronous layout** secara berulang (**layout thrashing**). Dengan memisahkan seluruh fase baca ke awal lalu mengeksekusi seluruh modifikasi DOM bersama-sama (seperti menumpuk node ke `DocumentFragment`), browser cukup menghitung Layout satu kali per frame.

## Menguji

```powershell
npm test
```
