# Solusi Latihan 4 — Migrasi Penggabungan String Manual `"Rp " + angka`

## Mengapa Pendekatan Ini Dipilih

Kode legacy sering menulis `"Rp " + price.toLocaleString()` tanpa menetapkan locale `id-ID`, sehingga di browser berbahasa Inggris tampil `Rp 150,000` dengan koma alih-alih titik. Membungkusnya lewat `migrateLegacyPriceString` menstandarkan seluruh output ke `Intl.NumberFormat('id-ID')` secara inkremental.
