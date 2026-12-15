# Solusi Latihan 2 — Kill Switch & Safe Default Fallback

## Mengapa Pendekatan Ini Dipilih

Ketika fitur baru menimbulkan lonjakan error di produksi, rollback container image membutuhkan waktu beberapa menit. Kill switch memungkinkan tim mematikan jalur fitur dalam hitungan detik, sementara `try/catch` ke `safeDefault` memastikan aplikasi tetap berjalan normal sekalipun server evaluasi flag sedang gangguan.
