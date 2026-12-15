# Solusi Latihan 4 — Jembatan Migrasi `VITE_*` Build-Time ke Runtime `env.js`

## Mengapa Pendekatan Ini Dipilih

Pada aplikasi legacy, ratusan komponen atau modul HTTP sering membaca `import.meta.env.VITE_API_URL` secara langsung sehingga memaksa tim me-rebuild image Docker per environment. Dengan membungkus pembacaan ke dalam `resolveApiBaseUrl`, `window.__ENV__.apiBaseUrl` selalu menang di container produksi sementara `VITE_*` tetap berfungsi sebagai fallback sementara sebelum seluruh modul dimigrasikan.
