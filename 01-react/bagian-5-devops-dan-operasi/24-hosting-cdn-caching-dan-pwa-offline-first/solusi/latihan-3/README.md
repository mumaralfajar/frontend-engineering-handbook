# Solusi Latihan 3 — Sinkronisasi Antrean Check-In Offline Idempoten

## Mengapa Pendekatan Ini Dipilih

Pada klinik dengan koneksi seluler tidak stabil, petugas tetap harus bisa melakukan check-in pasien saat offline. Setiap entri antrean di [IndexedDB](../../../../../05-lampiran/glosarium.md#indexeddb) membawa `idempotencyKey` unik sehingga jika koneksi terputus di tengah replay, pengiriman ulang tidak menciptakan check-in ganda di backend.
