# Solusi Latihan 4 — Gate Konfigurasi Publishing Design System ESM

## Mengapa Pendekatan Ini Dipilih

Paket design system tanpa `"sideEffects": false` dan `exports` berstruktur (`types` + `import`) membuat bundler aplikasi konsumen mengimpor seluruh komponen meski hanya memakai satu tombol. Memvalidasi field tersebut di CI menjaga ukuran bundle tetap ramping.
