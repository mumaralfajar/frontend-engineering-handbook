# Solusi Latihan 1 — Klasifikasi Batas Server vs Client Component

## Mengapa Pendekatan Ini Dipilih

Di App Router Next.js 16, setiap komponen secara default adalah Server Component. Menjaga secret/akses database tetap di server dan memisahkan event handler browser (`useState`, `onClick`) ke komponen daun Client mencegah kebocoran kredensial sekaligus memperkecil ukuran bundle JavaScript browser.
