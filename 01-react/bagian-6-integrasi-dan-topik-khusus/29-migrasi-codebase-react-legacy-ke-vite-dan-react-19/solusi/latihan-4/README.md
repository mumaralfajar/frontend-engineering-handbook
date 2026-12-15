# Solusi Latihan 4 — Deteksi Tes Enzyme Menuju Testing Library

## Mengapa Pendekatan Ini Dipilih

Enzyme tidak mendukung arsitektur React 18/19 dan menguji detail internal komponen lewat `shallow`. Mengidentifikasi berkas tes Enzyme lebih awal memungkinkan tim menggantinya secara bertahap dengan React Testing Library yang berfokus pada peran aksesibel.
