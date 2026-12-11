# Solusi Latihan 3 · Card Grid Responsif & Subgrid

Solusi untuk **Latihan 3 · [Menengah]** pada [materi modul F03](../../README.md).

## Kenapa solusinya begini

Membungkus lebar track minimum dengan `min(240px, 100%)` di dalam `minmax(...)` memastikan kolom menyusut menjadi `100%` pada layar sempit di bawah `240px` sehingga terbebas dari horizontal overflow. Sementara itu `grid-template-rows: subgrid` bersama `grid-row: span 3` pada `.card` mewariskan lintasan baris dari grid induk `.deck`, menjaga posisi judul, deskripsi, dan footer kartu tetap sejajar lintas kolom walaupun panjang konten tiap kartu berbeda. Fungsi `computeAutoColumns()` membuktikan perbedaan matematis antara `auto-fit` yang melipat kolom kosong dan `auto-fill` yang menyisakannya.

## Menguji

```powershell
npm test
```
