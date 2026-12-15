# Solusi Latihan 1 — Formatter IDR Bebas Floating-Point

## Mengapa Pendekatan Ini Dipilih

Menjumlahkan harga dengan bilangan desimal `number` atau menggabungkan string `"Rp " + angka` sering memicu selisih presisi (`0.1 + 0.2`) dan pemisah ribuan yang salah pada locale non-Indonesia. Memaksa input integer Rupiah lalu memformatnya dengan `Intl.NumberFormat('id-ID')` menjamin hasil presisi dan standar.
