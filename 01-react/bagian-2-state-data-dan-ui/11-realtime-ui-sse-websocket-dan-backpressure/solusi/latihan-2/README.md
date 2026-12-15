<!-- File: README.md -->
# Solusi Latihan 2 · Batch Buffer Backpressure dengan Fake Timer

Menahan lonjakan event stream dengan mengumpulkan pesan masuk lalu men-dispatch 1 batch tiap interval `150ms`.

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
