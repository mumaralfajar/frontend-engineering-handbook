# Solusi Latihan 1 — Parallel Fetching Bebas Waterfall

## Mengapa Pendekatan Ini Dipilih

Menulis `await fetchProduct()` lalu `await fetchPromo()` secara berurutan menggandakan latensi total halaman. Memulai keduanya lewat `Promise.all` memangkas waktu tunggu menjadi durasi query terlama saja.
