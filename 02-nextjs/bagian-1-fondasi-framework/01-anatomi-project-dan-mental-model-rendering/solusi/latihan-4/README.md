# Solusi Latihan 4 — Migrasi `getServerSideProps` ke Async Server Component

## Mengapa Pendekatan Ini Dipilih

Di Pages Router lama, `getServerSideProps` memaksa seluruh halaman menunggu query selesai dan mengirim seluruh objek `props` sebagai JSON hidrasi ke browser. Di App Router, fungsi pengambil data dipanggil langsung di dalam `async` Server Component dan hanya UI final yang dikirim.
