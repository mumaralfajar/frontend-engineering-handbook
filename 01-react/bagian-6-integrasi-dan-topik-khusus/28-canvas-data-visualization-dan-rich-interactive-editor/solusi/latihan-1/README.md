# Solusi Latihan 1 — Skala Backing Buffer Canvas HiDPI

## Mengapa Pendekatan Ini Dipilih

Pada layar Retina/HiDPI (`devicePixelRatio = 2`), kanvas berukuran CSS `400x150` akan tampak buram jika bitmap backing-nya tetap `400x150`. Mengalikan `canvas.width` dan `canvas.height` dengan DPR lalu memanggil `ctx.scale(dpr, dpr)` menghasilkan grafik tajam tanpa menggeser koordinat logis.
