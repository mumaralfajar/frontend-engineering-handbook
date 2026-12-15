# Solusi Latihan 2 · Klasifikasi Strategi Service Worker

`resolveSwStrategy` memastikan seluruh rute autentikasi, `/checkout`, dan permintaan non-`GET` selalu memakai `network-only` agar tidak pernah menyajikan status sesi usang dari cache.

```powershell
pnpm test
```
