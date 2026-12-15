<!-- File: README.md -->
# Solusi Latihan 1 · Kalkulator Exponential Reconnect Backoff

Menghitung jeda reconnect SSE/WebSocket secara bertingkat dengan batas maksimum (`maxMs`) serta jitter opsional.


Mengapa pola ini dipakai: batas `maxMs` bersama jitter mencegah ribuan klien melakukan reconnect pada detik yang sama (*thundering herd*) saat server pulih.
```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
