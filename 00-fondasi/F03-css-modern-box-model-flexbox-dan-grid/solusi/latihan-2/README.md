# Solusi Latihan 2 · App Shell Grid + Flexbox Toolbar Anti-Overflow

Solusi untuk **Latihan 2 · [Menengah]** pada [materi modul F03](../../README.md).

## Kenapa solusinya begini

Kerangka dua dimensi paling bersih disusun menggunakan `grid-template-areas` pada `.shell` dan mengubah susunannya pada media query `>= 768px` tanpa memindahkan node DOM HTML. Menulis `min-height: 100vh;` tepat di atas `min-height: 100dvh;` mencegah terpotongnya bagian bawah layar oleh bilah alamat browser mobile sekaligus menjaga kompatibilitas browser lama. Di dalam toolbar Flexbox, `.toolbar-title` wajib diberi `min-width: 0` karena batas bawaan `min-width: auto` akan mencegah `text-overflow: ellipsis` bekerja ketika judul panjang bertemu tombol aksi.

## Menguji

```powershell
npm test
```
