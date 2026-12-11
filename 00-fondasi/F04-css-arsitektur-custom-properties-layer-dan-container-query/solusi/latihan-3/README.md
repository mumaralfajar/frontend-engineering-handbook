# Solusi Latihan 3 · Token Tema Light/Dark 2-Tier & Kontras WCAG AA

Solusi untuk **Latihan 3 · [Menengah]** pada [materi modul F04](../../README.md).

## Kenapa solusinya begini

Menggunakan nilai hex mentah langsung di dalam komponen memaksa tim menyunting setiap file CSS saat menambah dark mode atau rebranding warna. Dengan arsitektur dua tingkat (`--raw-*` sebagai palet primitif dan `--surface-card`, `--ink-primary`, `--action-bg`, `--action-ink` sebagai token semantik), pergantian `[data-theme="dark"]` cukup menukar peta warna tingkat kedua — sambil mengaudit rasio kontras kedua mode terhadap batas WCAG AA `4.5:1` agar tombol teal terang tetap berpasangan dengan teks gelap `#0f172a`, bukan teks putih.

## Menguji

```powershell
npm test
```
