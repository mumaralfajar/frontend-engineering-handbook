# Solusi Latihan 4 — Pembersihan Service Worker Legacy

## Mengapa Pendekatan Ini Dipilih

Jika aplikasi legacy pernah mendaftarkan [Service Worker](../../../../../05-lampiran/glosarium.md#service-worker) yang meng-cache `index.html` dengan strategi `CacheFirst`, pengguna akan terus terjebak di aplikasi lama walaupun CDN sudah diperbaiki. Menyediakan skrip pembersihan `unregister` SW lama dan menghapus cache `legacy-*` memulihkan browser klien dengan aman sebelum [Workbox](../../../../../05-lampiran/glosarium.md#workbox) baru mengambil alih.
