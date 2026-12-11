# Solusi Latihan 2 · Promise Combinator (`allSettled` & `any`)

Solusi untuk **Latihan 2 · [Menengah]** pada [materi modul F08](../../README.md).

## Kenapa solusinya begini

Pada halaman dasbor multi-widget, memakai `Promise.all` bersifat rapuh karena gagalnya satu endpoint non-kritis membatalkan seluruh hasil widget lain yang sebenarnya berhasil. Memakai `Promise.allSettled` membiarkan data sehat tetap tampil dengan error parsial terisolasi, sementara `Promise.any` cocok saat memanggil beberapa mirror layanan redundan dan cukup membutuhkan satu respons sukses paling cepat tanpa diganggu mirror lain yang gagal lebih awal.

## Menguji

```powershell
npm test
```
