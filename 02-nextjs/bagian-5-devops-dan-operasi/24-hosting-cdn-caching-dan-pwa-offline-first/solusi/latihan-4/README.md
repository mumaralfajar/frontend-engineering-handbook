# Solusi Latihan 4 · Audit Header Keamanan & Cache Respons

`assertSafeCacheHeaders` mencegah insiden cache poisoning dengan menolak respons yang memiliki `Set-Cookie` sekaligus `Cache-Control: public`.

```powershell
pnpm test
```
