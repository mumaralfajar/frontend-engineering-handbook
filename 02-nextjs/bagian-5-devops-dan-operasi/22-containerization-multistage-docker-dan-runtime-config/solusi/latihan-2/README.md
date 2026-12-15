# Solusi Latihan 2 · Parser Runtime Config Fail-Fast

`parseRuntimeConfig` membaca variabel server wajib (`DATABASE_URL`, `REDIS_URL`, `PORT`), gagal cepat jika ada yang kosong/tidak valid tanpa membocorkan nilai secret lain, dan membekukan objek konfigurasi dengan `Object.freeze`.

```powershell
pnpm test
```
