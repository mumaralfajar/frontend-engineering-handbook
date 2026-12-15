<!-- File: README.md -->
# Solusi Latihan 2 · Kalkulator Rasio Kontras WCAG 2.2 AA

Menghitung relative luminance sRGB dan memeriksa apakah kombinasi warna teks/latar memenuhi standar kontras minimal `4.5:1`.


Mengapa pola ini dipakai: mengecek luminance secara matematis sejak CI atau unit test mencegah kombinasi warna rendah kontras lolos ke production.
```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
