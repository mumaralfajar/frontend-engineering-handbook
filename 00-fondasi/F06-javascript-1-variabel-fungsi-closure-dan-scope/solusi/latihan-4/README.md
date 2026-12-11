# Solusi Latihan 4 · Detektor Circular Dependency Grafik ES Modules

Solusi untuk **Latihan 4 · [Tantangan]** pada [materi modul F06](../../README.md).

## Kenapa solusinya begini

Circular import antar-file (`a.mjs -> b.mjs -> a.mjs`) sering menyebabkan simbol `export` bernilai belum terinisialisasi (TDZ error saat load modul) atau bundle bundler tidak terpotong dengan baik. Dengan melacak status kunjungan tiga warna (`unvisited`, `visiting`, `visited`) menggunakan Depth-First Search (DFS), setiap tepi balik menuju node berstatus `visiting` langsung menyingkap jalur siklus lengkap secara akurat dalam kompleksitas linier `O(V + E)`.

## Menguji

```powershell
npm test
```
