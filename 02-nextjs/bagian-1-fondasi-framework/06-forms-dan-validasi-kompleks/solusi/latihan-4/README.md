# Solusi Latihan 4 — Migrasi `pages/api/` + `fetch` ke Server Actions

## Mengapa Pendekatan Ini Dipilih

Pada kode Pages Router lama, setiap form memanggil `fetch('/api/cart', { method: 'POST' })` secara manual. Membungkus endpoint lama di balik Server Action memungkinkan komponen form langsung memakai `useActionState` dan progressive enhancement tanpa menunggu rewrite backend.
