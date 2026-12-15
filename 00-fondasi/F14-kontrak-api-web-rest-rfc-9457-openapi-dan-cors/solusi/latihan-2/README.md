# Solusi Latihan 2 · Parser Error RFC 9457 Problem Details ke UI Form

## Mengapa solusi ini dirancang demikian

Server produksi sering membalas dua jenis kegagalan berbeda: respons terstruktur `application/problem+json` (RFC 9457) berisi daftar `errors` per field, atau balasan HTML mentah saat reverse proxy mengalami `502`/`504`. Membaca respons sebagai teks sekali lalu mem-parse JSON di dalam `try/catch` mencegah crash `SyntaxError` sekaligus memetakan error field ke peta field form UI secara bersih.

## Cara menguji

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
