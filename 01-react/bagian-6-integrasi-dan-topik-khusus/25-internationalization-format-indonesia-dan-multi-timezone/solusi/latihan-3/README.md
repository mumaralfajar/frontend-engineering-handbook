# Solusi Latihan 3 — Lazy Namespace Loader & `Intl.PluralRules`

## Mengapa Pendekatan Ini Dipilih

Memuat kamus seluruh bahasa ke bundle awal menambah ukuran JavaScript secara sia-sia bagi pengguna yang hanya memakai satu bahasa. Loader per namespace memanggil dynamic import sesuai locale aktif, sementara `Intl.PluralRules` menghindari `if (count === 1)` yang rapuh di berbagai bahasa.
