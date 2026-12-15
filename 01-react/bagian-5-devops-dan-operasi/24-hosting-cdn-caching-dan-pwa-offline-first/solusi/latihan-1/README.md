# Solusi Latihan 1 — Aturan `Cache-Control` CDN

## Mengapa Pendekatan Ini Dipilih

Kesalahan paling sering saat deploy SPA di balik CDN adalah menyamakan TTL `index.html` dan `assets/*`. Dengan memisahkan `no-cache` pada `index.html` serta `sw.js` dan `immutable` satu tahun pada `/assets/*`, pengguna selalu memperoleh rilis terbaru tanpa mengunduh ulang aset yang tidak berubah.
