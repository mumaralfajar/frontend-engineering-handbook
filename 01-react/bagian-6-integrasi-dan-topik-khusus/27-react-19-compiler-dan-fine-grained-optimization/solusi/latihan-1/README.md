# Solusi Latihan 1 — Detektor Ketidakmurnian Render (Rules of React)

## Mengapa Pendekatan Ini Dipilih

React Compiler mengandalkan asumsi bahwa fungsi komponen bersifat murni (idempotent untuk props/state yang sama). Mendeteksi mutasi `props.*` dan panggilan `Math.random()` / `Date.now()` membantu tim membersihkan komponen sebelum mengaktifkan auto-memoization.
