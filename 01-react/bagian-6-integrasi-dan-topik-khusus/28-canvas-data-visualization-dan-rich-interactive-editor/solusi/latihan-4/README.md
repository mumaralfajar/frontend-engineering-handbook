# Solusi Latihan 4 — Migrasi Wrapper Class ke Ref Cleanup React 19

## Mengapa Pendekatan Ini Dipilih

Di React lama, widget Canvas atau chart pihak ketiga dibungkus dalam class component dengan `componentDidMount`, `componentDidUpdate`, dan `componentWillUnmount`. Pola ref callback dengan return cleanup function di React 19 menyatukan mount dan teardown dalam satu fungsi yang bersih dan mudah diuji.
