# Solusi Latihan 3 — Membuka Promise Server dengan `React.use()`

## Mengapa Pendekatan Ini Dipilih

Daripada memblokir Server Component dengan `await` untuk data sekunder seperti stok atau ulasan, Server Component dapat meneruskan `Promise` langsung ke Client Component lalu membukanya via `use(promise)` di dalam `<Suspense>`.
