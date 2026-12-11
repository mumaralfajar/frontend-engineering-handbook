# Solusi Latihan 1 · Kalkulator Specificity (`:where()`, `:is()`, `:has()`)

Solusi untuk **Latihan 1 · [Dasar]** pada [materi modul F04](../../README.md).

## Kenapa solusinya begini

Selector CSS Selectors Level 4 memperkenalkan fungsi relasional dengan bobot berbeda: `:where()` sengaja menurunkan specificity ke `[0, 0, 0]` agar base style komponen mudah di-override, sedangkan `:is()`, `:not()`, dan `:has()` mengambil bobot tertinggi di antara seluruh cabang argumennya. Implementasi parser juga melacak string literal di dalam atribut `[attr="a, b"]` serta pseudo-element satu titik dua (`:before`, `:after`, `:first-line`, `:first-letter`) sebagai `[0, 0, 1]` sesuai spesifikasi resmi.

## Menguji

```powershell
npm test
```
