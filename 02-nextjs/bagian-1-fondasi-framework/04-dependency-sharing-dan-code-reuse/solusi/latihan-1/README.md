# Solusi Latihan 1 — Penyaringan DTO Publik di Data Access Layer

## Mengapa Pendekatan Ini Dipilih

Mengembalikan langsung objek row database dari fungsi DAL dapat membocorkan kolom internal seperti `supplierCostIdr` ke payload RSC yang dikirim ke browser (`BR-04`). Fungsi mapper eksplisit memastikan hanya field publik yang keluar dari batas server.
