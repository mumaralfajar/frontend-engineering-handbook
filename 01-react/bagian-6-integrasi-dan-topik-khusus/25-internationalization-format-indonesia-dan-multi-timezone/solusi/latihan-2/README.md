# Solusi Latihan 2 — Konverter Deterministik WIB / WITA / WIT

## Mengapa Pendekatan Ini Dipilih

Menggunakan `date.getHours()` memakai zona waktu OS browser pengguna atau runner CI (yang umumnya UTC), sehingga jadwal outlet di Makassar bisa meleset 8 jam saat dirender atau diuji. Menetapkan opsi `timeZone` IANA eksplisit pada `Intl.DateTimeFormat` membuat hasil deterministik di semua mesin.
