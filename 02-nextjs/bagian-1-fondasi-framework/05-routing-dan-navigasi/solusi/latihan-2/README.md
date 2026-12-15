# Solusi Latihan 2 — Membaca `async params` di Next.js 16

## Mengapa Pendekatan Ini Dipilih

Sejak Next.js 15–16, `params` dan `searchParams` pada `page.tsx` dan `layout.tsx` bertipe `Promise`. Memvalidasi slug sebelum melakukan query ke database mencegah path traversal dan input tidak valid.
