# Solusi Latihan 2 — Penanganan `ChunkLoadError` dengan Single-Reload Guard

## Mengapa Pendekatan Ini Dipilih

Saat deploy baru menghapus hash chunk JS lama di CDN, tab browser yang sudah terbuka lebih dulu bisa mengalami `ChunkLoadError` ketika melakukan lazy-load rute baru. Reload otomatis satu kali dengan penanda `sessionStorage` menyembuhkan ketidakcocokan versi tersebut tanpa menimbulkan infinite reload loop bila jaringan benar-benar offline.
