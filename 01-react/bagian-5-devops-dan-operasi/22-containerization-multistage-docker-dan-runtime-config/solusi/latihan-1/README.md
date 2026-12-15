# Solusi Latihan 1 — Audit Multi-Stage Dockerfile & Nginx Non-Root

## Mengapa Pendekatan Ini Dipilih

Banyak image frontend di produksi masih memakai `FROM node` utuh (membengkak hingga >1 GB sekaligus membawa source code dan devDependencies) atau menjalankan Nginx sebagai `root` di port `80`. Fungsi `auditContainerSpec` memverifikasi enam syarat minimum sebelum image dipromosikan ke registry: pemisahan stage `builder` dan `nginx-unprivileged`, user non-root `101`, `HEALTHCHECK`, port `8080`, `try_files` SPA fallback, serta `no-store` khusus `/env.js`.
