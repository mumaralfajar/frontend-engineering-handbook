<!-- File: README.md -->
# Solusi Latihan 2 · Komponen `useReducer` FSM Pembayaran DP

Menunjukkan komponen dialog pembayaran DP berbasis `useReducer` dengan nominal integer rupiah dan pemulihan saat pembayaran gagal.


Mengapa pola ini dipakai: `useReducer` + `try/catch` memastikan UI tidak pernah terjebak di status `paying` saat promise ditolak dan nominal IDR selalu terhindar dari galat floating-point (`BR-02`).
```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
