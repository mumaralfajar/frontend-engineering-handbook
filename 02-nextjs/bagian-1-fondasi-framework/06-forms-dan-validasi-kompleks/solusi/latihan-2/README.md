# Solusi Latihan 2 — Perhitungan Ulang Harga di Server (`BR-01` & `BR-02`)

## Mengapa Pendekatan Ini Dipilih

Input harga yang dikirim dari browser dapat dimanipulasi lewat DevTools. Menghitung subtotal dari tabel harga server dengan aritmetika integer IDR menjaga keamanan transaksi dan bebas drift floating-point.
