# Solusi Latihan 2 — Validator Runtime Env & Fail-Fast Startup

## Mengapa Pendekatan Ini Dipilih

Karena `/env.js` dimuat saat container dijalankan dan bukan saat TypeScript dikompilasi, kesalahan konfigurasi environment di Kubernetes atau Docker Compose baru terlihat ketika browser membaca `window.__ENV__`. Validasi eksplisit menggunakan `validateRuntimeEnv` memastikan URL API terenkripsi (`https://` di luar `localhost`), enum `appEnv` dan `tenantMode` terjaga, serta objek hasil dibekukan (`Object.freeze`) agar tidak dimutasi skrip pihak ketiga.
