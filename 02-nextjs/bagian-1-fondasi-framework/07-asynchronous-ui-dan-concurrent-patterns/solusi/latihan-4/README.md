# Solusi Latihan 4 — Migrasi `getServerSideProps` Blocking ke Streaming Shells

## Mengapa Pendekatan Ini Dipilih

Di Pages Router, `getServerSideProps` menahan 1 byte HTML pertama sampai seluruh query selesai. Memisahkan query kritis (di-`await` di shell) dari query sekunder (di-stream lewat `<Suspense>`) menurunkan TTFB secara drastis.
