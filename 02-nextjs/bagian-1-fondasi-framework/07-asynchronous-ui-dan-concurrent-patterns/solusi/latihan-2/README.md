# Solusi Latihan 2 — Penempatan Nested `<Suspense>` Boundary

## Mengapa Pendekatan Ini Dipilih

Membungkus bagian lambat seperti ulasan dan rekomendasi dengan `<Suspense>` terpisah memungkinkan header dan info produk utama langsung di-stream ke browser tanpa menunggu query terlama selesai.
