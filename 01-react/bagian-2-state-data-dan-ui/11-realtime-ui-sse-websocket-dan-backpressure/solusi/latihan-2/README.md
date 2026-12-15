<!-- File: README.md -->
# Solusi Latihan 2 · Batch Buffer Backpressure dengan Fake Timer

Menahan lonjakan event stream dengan mengumpulkan pesan masuk lalu men-dispatch 1 batch tiap interval `150ms`.


Mengapa pola ini dipakai: menggabungkan burst event menjadi satu flush periodik menjaga UI tetap responsif dan mudah diuji secara deterministik dengan `vi.useFakeTimers()`.
```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
