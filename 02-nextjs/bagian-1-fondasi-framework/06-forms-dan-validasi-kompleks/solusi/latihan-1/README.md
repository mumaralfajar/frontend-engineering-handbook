# Solusi Latihan 1 — Validasi Server Action dengan Zod 4

## Mengapa Pendekatan Ini Dipilih

Karena Server Action diekspos sebagai HTTP POST endpoint publik, validasi hanya di browser dapat dilewati dengan `curl`. Memvalidasi `FormData` dengan `z.coerce` dan `safeParse` di server menjamin integritas data mutlak.
