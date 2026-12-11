# Solusi Latihan 3 · Pemeriksa Kontras WCAG 2.2 AA

Solusi untuk **Latihan 3 · [Menengah]** pada [materi modul F02](../../README.md).

## Kenapa solusinya begini

Mata manusia menangkap kecerahan warna secara non-linear: hijau berkontribusi jauh lebih besar (`0.7152`) terhadap tingkat keterbacaan dibandingkan biru (`0.0722`). Menghitung relative luminance sRGB yang benar menjamin design tokens tidak hanya tampak kontras di monitor desktop terang, tetapi tetap terbaca di ponsel di bawah sinar matahari maupun pengguna low-vision (`>= 4.5:1` teks normal, `>= 3.0:1` large text >= 18pt / 14pt bold).

## Menguji

```powershell
npm test
```
