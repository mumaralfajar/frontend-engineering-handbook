# Solusi Latihan 2 — Penentuan Header pada `proxy.ts` Next.js 16

## Mengapa Pendekatan Ini Dipilih

Di Next.js 16, konvensi `proxy.ts` menggantikan `middleware.ts` untuk menegaskan bahwa lapisan ini berada di batas jaringan sebelum routing atau rendering berjalan. Logika penentuan header ringan di sini tetap cepat dan deterministik.
