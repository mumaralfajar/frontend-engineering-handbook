# Solusi Latihan 4 — Migrasi Pola `useEffect` + `fetch` SPA ke Server-First

## Mengapa Pendekatan Ini Dipilih

Pada SPA React lama, komponen melakukan mount HTML kosong lalu menjalankan `useEffect` untuk mengambil data, menimbulkan network waterfall dan loading flicker. Memindahkan pemanggilan ke Server Component menghilangkan satu putaran jaringan browser ke server.
