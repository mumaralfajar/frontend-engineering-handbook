# Solusi Latihan 2 — Deduplikasi Query Per HTTP Request

## Mengapa Pendekatan Ini Dipilih

Di App Router, `layout.tsx`, `generateMetadata`, dan `page.tsx` sering membutuhkan data produk atau pengguna yang sama. Membungkus query DAL dengan `React.cache()` mencegah query ganda ke database dalam satu siklus request.
