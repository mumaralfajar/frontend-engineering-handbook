# Solusi Latihan 1 — Parser `ReadableStream` NDJSON & `AbortController`

## Mengapa Pendekatan Ini Dipilih

Chunk jaringan sering memotong baris JSON atau karakter UTF-8 multibyte di tengah-tengah. Menyimpan sisa baris ke variabel `buffer` dan memakai `TextDecoder.decode(value, { stream: true })` mencegah error parsing JSON serta karakter rusak saat streaming.
