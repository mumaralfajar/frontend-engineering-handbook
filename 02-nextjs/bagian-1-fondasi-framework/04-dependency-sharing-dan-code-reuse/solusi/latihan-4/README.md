# Solusi Latihan 4 — Migrasi Prop Drilling `getServerSideProps` ke DAL

## Mengapa Pendekatan Ini Dipilih

Di Pages Router, komponen bersarang sering menerima prop hasil `getServerSideProps` secara berantai dari atas ke bawah. Dengan DAL ber-`React.cache()`, komponen Server bersarang bisa memanggil fungsi DAL langsung tanpa prop drilling dan tanpa query ganda.
