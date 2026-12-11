# Solusi Latihan 4 · Laporan Berat Off-Main-Thread Menggunakan Worker Thread

Solusi untuk **Latihan 4 · [Tantangan]** pada [materi modul F09](../../README.md).

## Kenapa solusinya begini

Kalkulasi agregasi statistik puluhan atau ratusan ribu baris di main thread browser maupun server event loop akan membekukan animasi, input ketikan, dan pembaruan Frame UI. Memindahkan komputasi ke Web Worker terpisah (`node:worker_threads` di Node.js / `new Worker()` di browser) berkomunikasi asinkron lewat `postMessage`, disertai batas waktu eksplisit yang memanggil `worker.terminate()` agar thread pekerja yang macet tidak pernah bocor.

## Menguji

```powershell
npm test
```
