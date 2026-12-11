# Solusi Latihan 3 · Parser & Resolver Conflict Marker Git

Solusi untuk **Latihan 3 · [Menengah]** pada [materi modul F05](../../README.md).

## Kenapa solusinya begini

Setiap merge atau rebase conflict di Git memisahkan dua versi kode memakai penanda teks biasa `<<<<<<<`, `=======`, dan `>>>>>>>` (ditambah `||||||| ` bila style `diff3` / `zdiff3` aktif). Dengan membaca blok baris per baris secara terstruktur tanpa regex serakah lintas hunk, program memetakan setiap konflik dengan aman serta mendukung resolusi otomatis untuk `ours`, `theirs`, maupun penggabungan `both` tanpa meninggalkan satu pun marker tersisa.

## Menguji

```powershell
npm test
```
