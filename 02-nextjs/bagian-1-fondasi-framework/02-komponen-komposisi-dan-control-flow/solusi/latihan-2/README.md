# Solusi Latihan 2 — Pola Komposisi `children` Slot

## Mengapa Pendekatan Ini Dipilih

Client Component tidak boleh mengimpor Server Component secara langsung, tetapi dapat menerima hasil render Server Component sebagai `children` (atau slot prop lain). Dengan begitu, `ServerChild` tetap berjalan di server dan hanya hasil JSX ter-serialisasinya yang disisipkan.
