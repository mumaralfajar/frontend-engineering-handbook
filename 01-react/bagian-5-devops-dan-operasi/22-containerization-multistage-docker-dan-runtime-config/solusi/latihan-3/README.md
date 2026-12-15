# Solusi Latihan 3 — Generator `env.js` Aman dari Injeksi & Kebocoran Rahasia

## Mengapa Pendekatan Ini Dipilih

Menulis `env.js` dengan interpolasi string mentah rentan terhadap syntax error atau injeksi JavaScript ketika nilai environment mengandung tanda kutip, serta berisiko membocorkan rahasia server ke publik. Dengan `JSON.stringify` dan filter allowlist prefix `ANTRERAPI_` yang menolak pola `SECRET`/`TOKEN`/`PASSWORD`, hanya konfigurasi publik yang aman ditulis ke `/env.js`.
