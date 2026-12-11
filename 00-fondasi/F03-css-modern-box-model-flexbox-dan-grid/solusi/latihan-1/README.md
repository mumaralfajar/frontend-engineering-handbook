# Solusi Latihan 1 · Box Metrics & Kalkulator `clamp()`

Solusi untuk **Latihan 1 · [Dasar]** pada [materi modul F03](../../README.md).

## Kenapa solusinya begini

Pada mode bawaan `content-box`, `padding` dan `border` ikut ditambahkan di atas `width` sehingga lebar total membengkak melebihi kontainer dan memicu overflow horizontal. Dengan `border-box`, area konten otomatis menyusut supaya total kotak tetap persis sama. Fungsi `remToPx()` dan `calculateFluidClamp()` juga menerima `rootFontSizePx` secara eksplisit agar perilaku tipografi fluid dapat diverifikasi saat pengguna menaikkan ukuran font browser dari `16px` ke `20px`.

## Menguji

```powershell
npm test
```
