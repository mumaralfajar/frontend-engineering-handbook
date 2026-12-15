# Solusi Latihan 2 — Menjadwalkan Tugas Pasca-Response dengan `after()`

## Mengapa Pendekatan Ini Dipilih

Pencatatan analitik pencarian atau log audit tidak perlu memperlambat Time to First Byte (TTFB) halaman katalog. Pola `after()` menjadwalkan pekerjaan non-kritis setelah response HTML/RSC selesai dikirim ke browser.
