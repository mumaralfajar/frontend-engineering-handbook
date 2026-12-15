# Solusi Latihan 2 — Refactor `forwardRef` ke `ref`-as-prop React 19

## Mengapa Pendekatan Ini Dipilih

Di React 19, function component dapat menerima `ref` sebagai prop biasa sehingga pembungkus `forwardRef` tidak lagi diperlukan. Kode menjadi lebih ringkas dan tipe generik lebih mudah dibaca di TypeScript.
