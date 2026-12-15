# Solusi Latihan 2 — Nilai Turunan Murni Tanpa Boilerplate `useMemo`

## Mengapa Pendekatan Ini Dipilih

Pada kode React yang mematuhi Rules of React, React Compiler otomatis melakukan memoization pada ekspresi turunan seperti `selectActiveSlotIds(slots)` berdasarkan dependensi yang dibaca, sehingga developer tidak perlu membungkus setiap transformasi ringan dengan `useMemo` manual.
