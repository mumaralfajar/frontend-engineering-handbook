<!-- File: README.md -->
# Solusi Latihan 4 · React 19 `useOptimistic` dengan Rollback Otomatis

Menunjukkan pembaruan status check-in seketika memakai `useOptimistic` di dalam `startTransition` yang otomatis kembali ke status asal jika mutasi ditolak server.


Mengapa pola ini dipakai: `useOptimistic` di dalam `startTransition` memberi umpan balik instan sekaligus otomatis membatalkan status sementara ketika Promise gagal.
```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
