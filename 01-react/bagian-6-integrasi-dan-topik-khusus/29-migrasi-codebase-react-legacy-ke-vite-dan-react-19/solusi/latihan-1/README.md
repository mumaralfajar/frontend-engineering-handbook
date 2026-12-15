# Solusi Latihan 1 — Pemindai Blocker CRA ke Vite 8 & React 19

## Mengapa Pendekatan Ini Dipilih

Di Vite dan React 19, `process.env.REACT_APP_*` dan `ReactDOM.render` langsung mematahkan runtime bila tidak diganti lebih dulu. Memindai dua pola ini sebagai prioritas P0 mempercepat transisi dari `react-scripts` ke Vite 8.
