# Solusi Latihan 4 — Migrasi Toggle Hardcoded ke OpenFeature

## Mengapa Pendekatan Ini Dipilih

Pada kode legacy, fitur baru sering disembunyikan di balik `if (env !== 'production')`, yang memaksa tim melakukan deploy ulang hanya untuk menyalakan fitur di produksi. Membungkusnya dengan `resolveLegacyToggle` membuat evaluasi mengikuti provider OpenFeature secara bertahap tanpa mengubah seluruh komponen sekaligus.
